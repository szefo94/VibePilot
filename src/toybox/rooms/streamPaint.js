/**
 * Everything painted at the stream that the lake (lakePaint.js) has not got. Sizes follow the graphics level (lookKit.js tex).
 *
 *   gravel()      the bed, and with less light on it the mud of the banks: pebbles in sand
 *   rock()        a stone's skin, pale enough to be tinted by the vertices
 *   fur()         short hair that lies along v
 *   withe()       one hanging shoot of a willow: its root at the lower edge, narrow leaves on both sides
 *   grass()       a tuft of grass, its foot at the lower edge, nearly white so that the instance tints it
 *   burdock()     a large leaf with pale veins and the rain still on it, its stalk at the lower edge
 *   haze()        a soft bank of mist
 *   PICS          the flat pictures: what the Master Beaver and the forester have to say, for lookKit.js pictures()
 * Nothing three.js is built when this module loads.
 */
import { stream } from '../../world/roomKit.js';
import { tex } from './lookKit.js';

const TAU = Math.PI * 2, HAND = '"Comic Sans MS", "Chalkboard SE", "Comic Neue", cursive', SANS = 'Arial, sans-serif';
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r, a = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 2) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const text = (c, s, x, y, font, color, align = 'center') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
/** Draw at x, y and wherever else it has to be for the picture to repeat. */
const wrap = (c, W, H, x, y, r, fn) => { for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) if (x + dx > -r && x + dx < W + r && y + dy > -r && y + dy < H + r) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); } };
const clouds = (c, W, H, r, n, a, b) => { for (let i = 0; i < n; i++) { const x = r(0, W), y = r(0, H), q = r(30, 100); wrap(c, W, H, x, y, q, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, i % 2 ? a : b); g.addColorStop(1, 'rgba(128,120,100,0)'); c.fillStyle = g; c.fillRect(-q, -q, 2 * q, 2 * q); }); } };

export const gravel = () => tex(512, 512, (c, W, H) => {
    const r = stream(5); box(c, 0, 0, W, H, '#b3a382'); clouds(c, W, H, r, 40, 'rgba(90,76,50,0.3)', 'rgba(226,212,178,0.3)');
    for (let i = 0; i < 5200; i++) box(c, r(0, W), r(0, H), r(1, 3), r(1, 3), i % 2 ? `rgba(70,58,40,${r(0.1, 0.4)})` : `rgba(246,236,212,${r(0.1, 0.4)})`);
    for (let i = 0; i < 260; i++) { const x = r(0, W), y = r(0, H), q = r(3, i % 9 ? 9 : 17), v = r(112, 214), a = r(0, 3), k = r(0.6, 0.9), warm = r(0.82, 1); wrap(c, W, H, x, y, 22, () => { disc(c, 1.6, 2.4, q + 1, 'rgba(48,38,26,0.5)', q * k + 1, a); disc(c, 0, 0, q, `rgb(${v | 0},${v * (0.94 + 0.04 * warm) | 0},${v * warm | 0})`, q * k, a); disc(c, -q * 0.22, -q * 0.24, q * 0.55, 'rgba(255,255,250,0.22)', q * k * 0.5, a); if (i % 4 === 0) line(c, [[-q * 0.7, q * 0.2], [q * 0.7, -q * 0.1]], 'rgba(255,255,255,0.3)', 1); }); }
}, [1, 1]);

export const rock = () => tex(256, 256, (c, W, H) => {
    const r = stream(6); box(c, 0, 0, W, H, '#dcdad4'); clouds(c, W, H, r, 26, 'rgba(110,112,108,0.3)', 'rgba(255,255,250,0.34)');
    for (let i = 0; i < 2600; i++) box(c, r(0, W), r(0, H), r(0.8, 2.4), r(0.8, 2.4), i % 3 ? `rgba(60,62,62,${r(0.1, 0.4)})` : `rgba(255,255,255,${r(0.2, 0.6)})`);
    for (let i = 0; i < 9; i++) { let x = r(0, W), y = r(0, H), a = r(0, TAU); const pts = [[0, 0]]; let px = 0, py = 0; for (let k = 0; k < 7; k++) { a += r(-0.7, 0.7); px += Math.cos(a) * 13; py += Math.sin(a) * 13; pts.push([px, py]); } wrap(c, W, H, x, y, 100, () => { line(c, pts, 'rgba(50,50,48,0.42)', 1.6); line(c, pts.map(([u, v]) => [u + 1, v + 1.6]), 'rgba(255,255,255,0.35)', 1); }); }
    for (let i = 0; i < 12; i++) { const x = r(0, W), y = r(0, H), q = r(5, 13); wrap(c, W, H, x, y, 20, () => { disc(c, 0, 0, q, i % 3 ? 'rgba(206,214,182,0.5)' : 'rgba(222,186,96,0.5)', q * 0.8); disc(c, 1, 1, q * 0.6, 'rgba(150,156,130,0.25)', q * 0.5); }); } // (lichen)
}, [1, 1]);

export const fur = () => tex(256, 256, (c, W, H) => {
    const r = stream(12); box(c, 0, 0, W, H, '#d6cfc8');
    for (let i = 0; i < 2600; i++) { const x = r(0, W), y = r(0, H), l = r(12, 30), d = r(-4, 4), v = i % 3; wrap(c, W, H, x, y, 34, () => line(c, [[0, 0], [d * 0.4, l * 0.5], [d, l]], v === 0 ? `rgba(70,50,40,${r(0.12, 0.4)})` : v === 1 ? `rgba(255,250,240,${r(0.14, 0.5)})` : `rgba(170,150,130,${r(0.1, 0.3)})`, r(0.8, 2))); }
}, [1, 1]);

export const withe = () => tex(128, 512, c => {
    const r = stream(21); c.clearRect(0, 0, 128, 512); const at = t => [64 + 7 * Math.sin(t * 7), 512 - 506 * t]; line(c, Array.from({ length: 20 }, (_, i) => at(i / 19)), '#a8965a', 4);
    for (let i = 4; i < 64; i++) { const t = i / 64, [x, y] = at(t), s = i % 2 ? 1 : -1, l = r(40, 58) * (1.15 - t * 0.5), a = s * r(0.5, 0.95) - Math.PI / 2, v = r(150, 250) | 0; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgb(${v * 0.96 | 0},${v},${v * 0.8 | 0})`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.4, -8.5, l, 0); c.quadraticCurveTo(l * 0.4, 8.5, 0, 0); c.fill(); line(c, [[0, 0], [l * 0.9, 0]], 'rgba(255,255,220,0.4)', 1.3); c.restore(); }
});

export const grass = () => tex(256, 256, c => {
    const r = stream(25); c.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 44; i++) { const x0 = r(70, 186), x1 = x0 + (x0 - 128) * r(0.5, 1.3) + r(-22, 22), y1 = i < 16 ? r(6, 70) : r(60, 170), w = r(4, 8), v = r(150, 250), g = c.createLinearGradient(0, 256, 0, y1); g.addColorStop(0, `rgb(${v * 0.4 | 0},${v * 0.46 | 0},${v * 0.34 | 0})`); g.addColorStop(0.55, `rgb(${v * 0.86 | 0},${v * 0.92 | 0},${v * 0.78 | 0})`); g.addColorStop(1, `rgb(${v | 0},${v | 0},${v * 0.86 | 0})`); c.fillStyle = g; c.beginPath(); c.moveTo(x0 - w, 256); c.quadraticCurveTo(x0 - w * 0.6, y1 + 60, x1, y1); c.quadraticCurveTo(x0 + w, y1 + 64, x0 + w, 256); c.fill(); }
    for (let i = 0; i < 5; i++) { const x0 = r(90, 166), x1 = x0 + r(-34, 34), y1 = r(4, 40); line(c, [[x0, 256], [(x0 * 2 + x1) / 3, 150], [x1, y1]], '#cfcf9c', 2); for (let k = 0; k < 9; k++) disc(c, x1 + (k % 2 ? 4 : -4) + (x0 - x1) * k * 0.02, y1 + k * 6, 3, '#e8e0b0', 5, k % 2 ? 0.5 : -0.5); } // (gone to seed)
});

export const burdock = () => tex(256, 256, c => {
    const r = stream(23); c.clearRect(0, 0, 256, 256); const g = c.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, '#cfdca0'); g.addColorStop(0.3, '#a6c07c'); g.addColorStop(1, '#8fb06c'); c.fillStyle = g;
    const edge = (s, t) => [128 + s * 118 * Math.sin(Math.PI * Math.min(1, 0.13 + t * 0.87)) ** 0.75 * (1 - 0.22 * t) + s * 3 * Math.sin(t * 34), 250 - 244 * t]; c.beginPath(); c.moveTo(128, 236); for (let t = 0; t <= 1.001; t += 0.04) c.lineTo(...edge(1, t)); for (let t = 1; t >= 0; t -= 0.04) c.lineTo(...edge(-1, t)); c.fill();
    c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 46; i++) disc(c, r(0, 256), r(0, 256), r(8, 30), i % 2 ? 'rgba(54,92,46,0.2)' : 'rgba(224,232,160,0.16)', r(6, 20), r(0, 3));
    for (const [o, color, w] of [[3, 'rgba(44,72,34,0.4)', 4], [0, 'rgba(236,240,196,0.85)', 3]]) { line(c, [[128 + o, 240], [128 + o, 14]], color, w + 2); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = 226 - i * 29, l = 104 * (1 - i / 9); line(c, [[128 + o, y], [128 + s * l * 0.5 + o, y - 26 - i], [128 + s * l + o, y - 40 - i * 2]], color, w * 0.6); } }
    for (let i = 0; i < 34; i++) { const x = r(26, 230), y = r(20, 230), q = r(1.6, 5); disc(c, x + 1, y + 1.6, q, 'rgba(30,56,26,0.45)'); disc(c, x, y, q, 'rgba(206,228,208,0.75)'); disc(c, x - q * 0.3, y - q * 0.35, q * 0.35, '#ffffff'); }
});

export const haze = () => tex(128, 64, (c, w, h) => { for (let i = 0; i < 9; i++) { const a = w * (0.2 + 0.075 * i), b = h * (0.5 + 0.1 * Math.sin(i * 2.3)), q = h * (0.26 + 0.1 * Math.sin(i * 1.7)), g = c.createRadialGradient(a, b, 0, a, b, q); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } });

const planks = (c, w, h, seed) => { const r = stream(seed); box(c, 0, 0, w, h, '#c9a878'); for (let i = 0; i < 60; i++) { const y = r(0, h); line(c, [[0, y], [w * 0.5, y + r(-3, 3)], [w, y + r(-3, 3)]], `rgba(96,64,32,${r(0.06, 0.3)})`, r(0.8, 2.4)); } for (let i = 1; i < 3; i++) box(c, 0, h * i / 3 - 1, w, 3, 'rgba(56,36,20,0.7)'); };
const paw = (c, x, y, s, color) => { disc(c, x, y, 7 * s, color, 6 * s); for (let i = 0; i < 4; i++) disc(c, x - 9 * s + i * 6 * s, y - 9 * s - (i % 3 ? 3 * s : 0), 2.8 * s, color, 3.6 * s); };
export const PICS = {
    site: [340, 230, (c, w, h) => { planks(c, w, h, 31); box(c, 14, 14, w - 28, h - 28, '#f2cf4a'); box(c, 14, 14, w - 28, 44, '#2d4f86'); text(c, 'TU POWSTAJE TAMA', w / 2, 45, `900 27px ${SANS}`, '#fff6d8'); ['Inwestor: M. Bóbr', 'Wykonawca: M. Bóbr', 'Kierownik: też M. Bóbr', 'Pozwolenie: no… tego…'].forEach((s, i) => text(c, s, 32, 90 + i * 32, `bold 21px ${HAND}`, i === 3 ? '#b03224' : '#38302a', 'left')); paw(c, 290, 188, 1.6, '#6a4426'); }],
    frogs: [230, 150, (c, w, h) => { planks(c, w, h, 32); text(c, 'UWAGA', w / 2, 42, `900 32px ${SANS}`, '#b03224'); text(c, 'przejście żab', w / 2, 74, `bold 25px ${HAND}`, '#3a2a1a'); for (const x of [70, 160]) { disc(c, x, 116, 20, '#4a8a3a', 13); for (const s of [-1, 1]) { disc(c, x + s * 9, 103, 6, '#4a8a3a'); disc(c, x + s * 9, 102, 2.6, '#f2d84a'); line(c, [[x + s * 17, 120], [x + s * 30, 112], [x + s * 27, 130]], '#4a8a3a', 5); } } }],
    gauge: [44, 300, (c, w, h) => { box(c, 0, 0, w, h, '#f2efe4'); for (let i = 0; i < 15; i++) { box(c, i % 2 ? 4 : 18, i * 20, 20, 10, i < 4 ? '#c03a2a' : '#25303a'); if (i % 3 === 0) text(c, `${15 - i}`, i % 2 ? 33 : 9, i * 20 + 15, `bold 13px ${SANS}`, '#25303a'); } }],
    notice: [120, 150, (c, w, h) => { box(c, 0, 0, w, h, '#f4f1e6'); text(c, 'ZAGINĘŁO', 60, 28, `900 20px ${SANS}`, '#b03224'); text(c, '5 kaczuszek', 60, 50, `bold 16px ${HAND}`, '#33302c'); for (let i = 0; i < 5; i++) { const x = 22 + i * 19, y = 84 + (i % 2) * 6; disc(c, x, y, 8, '#f0c83a', 6); disc(c, x + 5, y - 8, 4.6, '#f0c83a'); disc(c, x + 6.4, y - 9, 1, '#222'); disc(c, x + 10, y - 7.4, 2.4, '#e0802a', 1.2); } text(c, 'nagroda: kwa!', 60, 118, `bold 14px ${HAND}`, '#33302c'); text(c, 'Mama', 84, 138, `italic 15px ${HAND}`, '#3a5a8a'); }],
};
