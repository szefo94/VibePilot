/**
 * Everything painted in the stormy attic (atticLook.js, atticClutter.js). Its pictures are kept small for phones: one of boards serves roof and
 * walls, one of floorboards the floor, and what keeps them from looking repeated (damp, soot, dark corners) is in the vertices, not in the picture.
 *
 *   floorboards(), boards(), carpet(), cobweb(), grit()   a texture each, smaller on the lower graphics levels
 *   decals(list)                       one mesh of flat pictures out of one sheet; `list` is filled by pasted()
 *   pasted(list, x, y, z, turn)        a placer for pictures on one turned piece: (name, w, h, dx, dy, dz, turn). A picture faces +z
 *                                      before it is turned; the names are CELLS below
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { canvasTexture, speckle, star, stream } from '../../world/roomKit.js';

const TAU = Math.PI * 2, SCALE = { high: 1, medium: 0.72 };
/** A painted texture of w × h, drawn smaller where the graphics level asks for less. */
const tex = (w, h, paint, repeat) => { const k = SCALE[quality().name] ?? 0.5; return canvasTexture(Math.round(w * k), Math.round(h * k), c => { c.scale(k, k); paint(c, w, h); }, repeat); };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const text = (c, s, x, y, font, color, align = 'center') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };

// --- Boards -----------------------------------------------------------------------------------------------------------------
/** Old planks running along x. The picture closes on itself at both edges, so that it repeats without a seam. */
function planks(c, w, h, { seed, rows, hue, sat, light, spread }) {
    const r = stream(seed), t = h / rows;
    for (let j = 0; j < rows; j++) {
        const cuts = [r(0, w * 0.3)]; while (cuts.at(-1) < w) cuts.push(cuts.at(-1) + r(w * 0.36, w * 0.62)); cuts.pop(); if (cuts.length > 1 && cuts[0] + w - cuts.at(-1) < w * 0.2) cuts.pop();
        cuts.forEach((x0, i) => {
            const len = (cuts[i + 1] ?? cuts[0] + w) - x0, tone = r(-spread, spread), hu = hue + r(-5, 5), y0 = j * t, grain = Array.from({ length: 30 }, () => [r(2, t - 2), r(-4, 4), r(0.5, 2), r(0.08, 0.34), r()]), knots = Array.from({ length: r() < 0.6 ? 1 : 0 }, () => [r(40, len - 40), t * r(0.3, 0.7), r(4, 8)]), wear = [r(0, len), r(60, 160)];
            for (const x of [x0, x0 - w]) { // (a plank that runs over the edge comes in again on the other side)
                c.save(); c.beginPath(); c.rect(x, y0, len, t); c.clip();
                box(c, x, y0, len, t, `hsl(${hu}, ${sat}%, ${light + tone}%)`);
                const g = c.createLinearGradient(x + wear[0] - wear[1], 0, x + wear[0] + wear[1], 0); g.addColorStop(0, 'rgba(255,240,215,0)'); g.addColorStop(0.5, 'rgba(255,240,215,0.13)'); g.addColorStop(1, 'rgba(255,240,215,0)'); c.fillStyle = g; c.fillRect(x, y0, len, t);
                for (const [y, a, lw, k, dark] of grain) { c.strokeStyle = dark < 0.72 ? `hsla(${hu - 6}, ${sat + 10}%, ${light * 0.42}%, ${k})` : `hsla(${hu + 6}, ${sat}%, ${light + 26}%, ${k * 0.7})`; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y0 + y); c.bezierCurveTo(x + len * 0.3, y0 + y + a, x + len * 0.7, y0 + y - a, x + len, y0 + y + a * 0.4); c.stroke(); }
                for (const [kx, ky, q] of knots) { for (let n = 5; n > 0; n--) { c.strokeStyle = `hsla(${hu - 8}, ${sat + 12}%, ${light * 0.36}%, ${0.6 - n * 0.09})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x + kx, y0 + ky, q + n * 5, q * 0.6 + n * 2.6, 0, 0, TAU); c.stroke(); } disc(c, x + kx, y0 + ky, q, `hsl(${hu - 8}, ${sat + 10}%, ${light * 0.3}%)`, q * 0.65); }
                box(c, x, y0, len, 2.5, 'rgba(255,240,214,0.22)'); box(c, x, y0 + t - 7, len, 7, 'rgba(18,10,6,0.32)'); box(c, x, y0 + t - 3.4, len, 3.4, 'rgba(10,6,4,0.92)'); box(c, x + len - 3, y0, 3, t, 'rgba(10,6,4,0.9)'); box(c, x, y0, 2, t, 'rgba(255,240,214,0.18)');
                for (const nx of [10, len - 13]) for (const ny of [0.24, 0.74]) { disc(c, x + nx, y0 + t * ny, 3.2, 'rgba(120,58,26,0.4)', 5); disc(c, x + nx, y0 + t * ny, 2.2, '#1b1716'); disc(c, x + nx - 0.7, y0 + t * ny - 0.7, 0.8, 'rgba(255,255,255,0.4)'); }
                c.restore();
            }
        });
    }
}
export const floorboards = () => tex(1024, 1024, (c, w, h) => {
    planks(c, w, h, { seed: 23, rows: 9, hue: 30, sat: 24, light: 55, spread: 7 }); const r = stream(41);
    for (let i = 0; i < 70; i++) { const x = r(20, w - 90), y = r(10, h - 30), l = r(14, 70); line(c, [[x, y], [x + l, y + r(-16, 16)]], `rgba(255,240,214,${r(0.06, 0.2)})`, r(0.7, 1.8)); }
    speckle(c, w, h, r, 500, ['rgba(255,240,210,0.1)', 'rgba(20,12,8,0.14)'], 1, 4);
}, [2, 1.5]);
export const boards = () => tex(1024, 1024, (c, w, h) => { planks(c, w, h, { seed: 29, rows: 8, hue: 27, sat: 25, light: 50, spread: 6 }); speckle(c, w, h, stream(42), 500, ['rgba(255,240,210,0.07)', 'rgba(10,8,8,0.13)'], 1, 5); }, [1, 1]);
/** Brick, clay, cardboard, paper: nearly white and grainy, to be multiplied by the vertex colours. */
export const grit = () => canvasTexture(256, 256, (c, w, h) => { const r = stream(43); box(c, 0, 0, w, h, '#ece8e2'); speckle(c, w, h, r, 2600, ['rgba(60,46,40,0.055)', 'rgba(255,255,255,0.16)', 'rgba(90,70,60,0.045)'], 0.5, 2.4); for (let i = 0; i < 40; i++) line(c, [[r(0, w), r(0, h)], [r(0, w), r(0, h)]].map((p, k, a) => (k ? [a[0][0] + r(-22, 22), a[0][1] + r(-8, 8)] : p)), 'rgba(70,54,46,0.16)', 1); }, [1, 1]);
export const cobweb = () => canvasTexture(256, 256, (c, w) => {
    const r = stream(44), spokes = Array.from({ length: 8 }, (_, i) => i / 7 * Math.PI / 2 + (i % 7 ? r(-0.05, 0.05) : 0)), P = (a, q) => [Math.cos(a) * q, Math.sin(a) * q];
    for (const a of spokes) line(c, [[0, 0], P(a, w * r(0.82, 1))], 'rgba(232,238,250,0.7)', 1.2);
    for (let q = 18; q < w * 0.86; q += r(11, 19)) for (let i = 0; i < 7; i++) { if (r() < 0.1) continue; const [x, y] = P(spokes[i], q), [x1, y1] = P(spokes[i + 1], q), [mx, my] = P((spokes[i] + spokes[i + 1]) / 2, q * 0.88); c.strokeStyle = 'rgba(232,238,250,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, x1, y1); c.stroke(); }
});
/** A Persian carpet gone thin in the middle, where people used to walk. */
export const carpet = () => tex(640, 420, (c, w, h) => {
    const r = stream(45), frame = (i, color) => box(c, i, i, w - 2 * i, h - 2 * i, color); frame(0, '#6d2723'); frame(8, '#d8bd84'); frame(13, '#24454c'); frame(56, '#d8bd84'); frame(61, '#8a322c');
    const flower = (x, y, s, a, b) => { for (let i = 0; i < 6; i++) disc(c, x + Math.cos(i * TAU / 6) * s, y + Math.sin(i * TAU / 6) * s, s * 0.55, a); disc(c, x, y, s * 0.55, b); };
    for (let i = 0; i < 15; i++) for (const y of [34, h - 34]) flower(34 + i * (w - 68) / 14, y, 10, i % 2 ? '#c96a4c' : '#d8bd84', i % 2 ? '#d8bd84' : '#a03a30'); for (let i = 1; i < 9; i++) for (const x of [34, w - 34]) flower(x, 34 + i * (h - 68) / 9, 10, i % 2 ? '#c96a4c' : '#d8bd84', '#24454c');
    c.save(); c.translate(w / 2, h / 2); const gem = (a, b, color) => poly(c, Array.from({ length: 48 }, (_, i) => { const q = i / 48 * TAU, k = 1 + 0.09 * Math.cos(q * 12); return [Math.cos(q) * a * k, Math.sin(q) * b * k]; }), color);
    for (const s of [-1, 1]) { poly(c, [[s * 128, -12], [s * 196, 0], [s * 128, 12]], '#d8bd84'); for (const t of [-1, 1]) { c.save(); c.translate(s * 214, t * 104); c.rotate(s * t * 0.6); for (let i = 0; i < 5; i++) { disc(c, -s * i * 17, -t * i * 5, 15 - i * 2, i % 2 ? '#d8bd84' : '#24454c', 9 - i); } c.restore(); } }
    gem(136, 98, '#d8bd84'); gem(128, 90, '#24454c'); gem(92, 62, '#d8bd84'); gem(85, 56, '#a03a30'); for (let i = 0; i < 12; i++) flower(Math.cos(i * TAU / 12) * 108, Math.sin(i * TAU / 12) * 75, 5, '#d8bd84', '#c96a4c'); c.fillStyle = '#e8cf98'; star(c, 0, 0, 40); flower(0, 0, 9, '#24454c', '#e8cf98'); c.restore();
    const worn = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.45); worn.addColorStop(0, 'rgba(206,184,150,0.3)'); worn.addColorStop(1, 'rgba(206,184,150,0)'); c.fillStyle = worn; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) box(c, r(0, w), r(0, h), 1.4, 2.6, i % 2 ? 'rgba(255,240,214,0.12)' : 'rgba(16,6,6,0.17)');
});

// --- Pictures ---------------------------------------------------------------------------------------------------------------
const SIZE = 1024, SERIF = 'Georgia, serif', SANS = 'Arial, sans-serif';
/** [x, y, w, h] on the sheet. */
const CELLS = {
    clock: [0, 0, 224, 224], pilot: [224, 0, 176, 224], lady: [400, 0, 176, 224], ship: [576, 0, 256, 192], map: [768, 192, 256, 192], volt: [832, 0, 96, 96], record: [928, 0, 96, 96], dial: [832, 96, 192, 96],
    news: [0, 224, 192, 256], music: [192, 224, 160, 224], chart: [352, 224, 64, 320], poster: [416, 224, 192, 288], crate: [608, 192, 160, 96], crate2: [608, 288, 160, 96],
    paris: [608, 384, 104, 104], roma: [712, 384, 104, 104], liner: [816, 384, 104, 104], air: [920, 384, 104, 104],
    photo0: [416, 512, 96, 112], photo1: [512, 512, 96, 112], photo2: [608, 488, 96, 112], photo3: [704, 488, 96, 112],
    fragile: [0, 480, 176, 80], xmas: [176, 480, 176, 80], toys: [0, 560, 176, 80], hole: [176, 560, 80, 80], letter: [256, 560, 144, 96], glass: [800, 488, 112, 224], jam: [912, 488, 112, 72], face: [912, 560, 112, 112],
};
const old = (c, w, h, color = '#e9dcbc') => { box(c, 0, 0, w, h, color); const g = c.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.8); g.addColorStop(0, 'rgba(120,80,40,0)'); g.addColorStop(1, 'rgba(110,70,34,0.42)'); c.fillStyle = g; c.fillRect(0, 0, w, h); };
const jet = (c, x, y, s, a, color) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); poly(c, [[0, -30], [5, -10], [38, -2], [38, 6], [5, 8], [4, 24], [14, 30], [-14, 30], [-4, 24], [-5, 8], [-38, 6], [-38, -2], [-5, -10]], color); c.restore(); };
const sticker = (bg, rim, paint) => (c, w, h) => { disc(c, w / 2, h / 2, w / 2, rim); disc(c, w / 2, h / 2, w / 2 - 5, bg); paint(c, w, h); };
const photo = paint => (c, w, h) => { box(c, 0, 0, w, h, '#efe6cf'); c.save(); c.beginPath(); c.rect(7, 7, w - 14, h - 28); c.clip(); box(c, 0, 0, w, h, '#c2a67c'); paint(c, w, h); c.restore(); };
const SEPIA = '#4a3522';
/** Head and shoulders in oils: [backdrop, coat, skin], then what is on the head. */
const portrait = (bg, coat, hat) => (c, w, h) => {
    const g = c.createRadialGradient(w * 0.42, h * 0.36, 10, w / 2, h / 2, h * 0.7); g.addColorStop(0, bg); g.addColorStop(1, '#17120f'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    poly(c, [[14, h], [30, h - 52], [70, h - 74], [w - 70, h - 74], [w - 30, h - 52], [w - 14, h]], coat); box(c, w / 2 - 14, h - 96, 28, 30, '#c08d68'); disc(c, w / 2, h * 0.42, 36, '#dfae86', 45); disc(c, w / 2 + 12, h * 0.44, 26, 'rgba(120,60,30,0.2)', 40);
    for (const s of [-1, 1]) { disc(c, w / 2 + s * 14, h * 0.4, 4.2, '#241a14'); disc(c, w / 2 + s * 14 - 1.4, h * 0.4 - 1.6, 1.3, '#fff'); line(c, [[w / 2 + s * 8, h * 0.355], [w / 2 + s * 20, h * 0.35]], '#6a4a30', 3); disc(c, w / 2 + s * 21, h * 0.48, 7, 'rgba(214,90,70,0.32)'); }
    line(c, [[w / 2, h * 0.42], [w / 2 - 4, h * 0.48], [w / 2 + 2, h * 0.485]], '#a86e4c', 2.4); hat(c, w, h); for (let i = 0; i < 26; i++) line(c, [[i * 8 - 20, 0], [i * 8 + 14, h]], 'rgba(255,240,210,0.03)', 2);
};
const PAINT = {
    clock(c, w, h) { const m = w / 2; box(c, 0, 0, w, h, '#5a3d26'); disc(c, m, m, m - 2, '#c79a4a'); disc(c, m, m, m - 8, '#f4e9cc'); disc(c, m, m, 58, '#e8d8ae'); c.strokeStyle = '#8a6a3a'; c.lineWidth = 1.6; c.beginPath(); c.arc(m, m, 58, 0, TAU); c.stroke(); for (let i = 0; i < 60; i++) { const a = i * TAU / 60, q = i % 5 ? 98 : 94; line(c, [[m + Math.sin(a) * q, m - Math.cos(a) * q], [m + Math.sin(a) * 102, m - Math.cos(a) * 102]], '#2a1c12', i % 5 ? 1.2 : 3); }
        c.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { c.save(); c.translate(m, m); c.rotate(i * TAU / 12); text(c, s, 0, -77, `bold 24px ${SERIF}`, '#2a1c12'); c.restore(); }); c.textBaseline = 'alphabetic'; c.fillStyle = '#c79a4a'; star(c, m, m + 30, 9); text(c, 'ANNO 1888', m, m - 26, `11px ${SERIF}`, '#5a4326'); },
    pilot: portrait('#7a6a4a', '#5a4632', (c, w, h) => { poly(c, [[w / 2 - 42, h * 0.42], [w / 2 - 40, h * 0.24], [w / 2, h * 0.15], [w / 2 + 40, h * 0.24], [w / 2 + 42, h * 0.42], [w / 2 + 33, h * 0.5], [w / 2 + 30, h * 0.31], [w / 2 - 30, h * 0.31], [w / 2 - 33, h * 0.5]], '#4a2f1d'); for (const s of [-1, 1]) { disc(c, w / 2 + s * 16, h * 0.25, 15, '#c79a4a', 12); disc(c, w / 2 + s * 16, h * 0.25, 11, '#8fb4c4', 8.5); } poly(c, [[w / 2 - 20, h * 0.525], [w / 2, h * 0.5], [w / 2 + 20, h * 0.525], [w / 2 + 28, h * 0.505], [w / 2 + 16, h * 0.555], [w / 2, h * 0.535], [w / 2 - 16, h * 0.555], [w / 2 - 28, h * 0.505]], '#e8e0d0'); poly(c, [[w / 2 - 30, h - 78], [w / 2 + 30, h - 78], [w / 2 + 20, h - 48], [w / 2 - 34, h - 38]], '#f0e6d0'); }),
    lady: portrait('#4a6a6a', '#6a2f3f', (c, w, h) => { disc(c, w / 2, h * 0.15, 19, '#b8b0a6'); poly(c, [[w / 2 - 41, h * 0.44], [w / 2 - 41, h * 0.27], [w / 2 - 22, h * 0.19], [w / 2 + 22, h * 0.19], [w / 2 + 41, h * 0.27], [w / 2 + 41, h * 0.44], [w / 2 + 30, h * 0.32], [w / 2, h * 0.27], [w / 2 - 30, h * 0.32]], '#c4bcb0'); line(c, [[w / 2 - 11, h * 0.525], [w / 2, h * 0.54], [w / 2 + 11, h * 0.525]], '#a8443a', 4); c.strokeStyle = '#d9ae5a'; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.arc(w / 2 + s * 14, h * 0.4, 10, 0, TAU); c.stroke(); } for (let i = 0; i < 9; i++) disc(c, w / 2 - 28 + i * 7, h - 74 + Math.sin(i / 8 * Math.PI) * 13, 3.6, '#f4efe4'); }),
    ship(c, w, h) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a6f86'); g.addColorStop(0.55, '#e0b98a'); g.addColorStop(0.56, '#3d6470'); g.addColorStop(1, '#1d3640'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = stream(3); for (let i = 0; i < 60; i++) { const y = r(110, h), x = r(0, w); line(c, [[x, y], [x + 12, y - 3], [x + 24, y]], 'rgba(230,240,236,0.4)', 2); } poly(c, [[70, 112], [186, 106], [168, 138], [90, 138]], '#4a2f1d'); for (const [x, t] of [[98, 34], [130, 18], [160, 40]]) { line(c, [[x, 110], [x, t]], '#2a1c12', 3); for (let i = 0; i < 2; i++) poly(c, [[x - 15, t + 8 + i * 32], [x + 13, t + 5 + i * 32], [x + 17, t + 33 + i * 32], [x - 18, t + 36 + i * 32]], '#f0e4c8'); } line(c, [[186, 106], [216, 88]], '#2a1c12', 3); },
    map(c, w, h) { old(c, w, h, '#dcc692'); c.strokeStyle = 'rgba(90,60,30,0.3)'; c.lineWidth = 1; for (let i = 1; i < 8; i++) { c.strokeRect(8, 8, i * 30, h - 16); if (i < 6) c.strokeRect(8, 8, w - 16, i * 30); } for (const [x, y, a, b] of [[70, 74, 42, 26], [96, 98, 24, 20], [176, 62, 34, 20], [196, 128, 26, 24], [60, 146, 20, 14]]) { disc(c, x, y, a + 3, '#7a5a30', b + 3); disc(c, x, y, a, '#a9a566', b); } for (const [x, y] of [[66, 72], [84, 66], [178, 60]]) poly(c, [[x - 9, y + 7], [x, y - 9], [x + 9, y + 7]], '#6a4a2a'); c.setLineDash([7, 6]); line(c, [[84, 104], [120, 130], [150, 110], [196, 130]], '#a8332a', 3); c.setLineDash([]); line(c, [[188, 122], [204, 138]], '#a8332a', 5); line(c, [[204, 122], [188, 138]], '#a8332a', 5); c.fillStyle = '#6a4a2a'; star(c, 226, 34, 15); box(c, w / 2 - 1, 0, 2, h, 'rgba(80,50,20,0.35)'); box(c, 0, h / 2 - 1, w, 2, 'rgba(80,50,20,0.35)'); },
    volt(c, w, h) { box(c, 0, 0, w, h, '#1a1a1a'); box(c, 5, 5, w - 10, h - 10, '#f2c21e'); poly(c, [[56, 14], [26, 54], [44, 54], [36, 82], [70, 40], [51, 40]], '#1a1a1a'); },
    record(c, w) { disc(c, w / 2, w / 2, w / 2, '#a83228'); disc(c, w / 2, w / 2, 40, '#c9483a'); text(c, 'STORM', w / 2, 32, `bold 15px ${SERIF}`, '#f4e6c4'); text(c, 'WALTZ', w / 2, 74, `bold 15px ${SERIF}`, '#f4e6c4'); disc(c, w / 2, w / 2, 5, '#111'); },
    dial(c, w, h) { box(c, 0, 0, w, h, '#f0d89a'); for (let i = 0; i < 25; i++) box(c, 12 + i * 7, 26, 1.6, i % 4 ? 9 : 17, '#3a2718'); text(c, 'LONDON  WARSAW  PARIS', w / 2, 62, `bold 12px ${SANS}`, '#7a3a24'); text(c, 'OSLO   ROMA   WIEN', w / 2, 80, `bold 12px ${SANS}`, '#3a2718'); box(c, 118, 12, 3, 72, '#c0341f'); },
    news(c, w, h) { old(c, w, h, '#d9d0b8'); text(c, 'THE EVENING KITE', w / 2, 30, `bold 18px ${SERIF}`, '#2a2622'); box(c, 10, 38, w - 20, 2, '#2a2622'); text(c, 'STORM OVER TOWN', w / 2, 62, `bold 17px ${SERIF}`, '#2a2622'); box(c, 12, 74, 98, 74, '#8a8478'); jet(c, 61, 112, 1, 0.7, '#2a2622'); for (let y = 78; y < h - 12; y += 7) for (const x of y < 152 ? [118] : [12, 73, 134]) box(c, x, y, x > 113 && x < 130 ? 62 : 48, 2.6, 'rgba(42,38,34,0.6)'); },
    music(c, w, h) { old(c, w, h, '#efe6cc'); text(c, 'Lullaby', w / 2, 24, `italic bold 20px ${SERIF}`, '#2a2018'); const r = stream(12); for (let j = 0; j < 5; j++) { const y = 42 + j * 35; for (let i = 0; i < 5; i++) box(c, 10, y + i * 5, w - 20, 1, '#5a4a3a'); for (let i = 0; i < 7; i++) { const x = 24 + i * 18, q = y + r(0, 20); disc(c, x, q, 4, '#1f1812', 3); line(c, [[x + 3.4, q], [x + 3.4, q - 17]], '#1f1812', 1.5); } } },
    chart(c, w, h) { old(c, w, h, '#e4cf9e'); for (let i = 0; i < 31; i++) box(c, 0, h - 8 - i * 10, i % 5 ? 12 : 24, 2, '#4a3018'); for (let i = 1; i < 6; i++) text(c, 60 + i * 20, 42, h - 3 - i * 50, `bold 13px ${SANS}`, '#4a3018'); for (const [y, k] of [[232, '#a8332a'], [186, '#2f5f7a'], [130, '#4a7a3a']]) line(c, [[24, y], [62, y - 2]], k, 4); },
    poster(c, w, h) { box(c, 0, 0, w, h, '#e6d3a4'); box(c, 8, 8, w - 16, h - 16, '#a83a2c'); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; poly(c, [[w / 2, 134], [w / 2 + Math.cos(a) * 200, 134 + Math.sin(a) * 200], [w / 2 + Math.cos(a + 0.22) * 200, 134 + Math.sin(a + 0.22) * 200]].map(([x, y]) => [Math.max(8, Math.min(w - 8, x)), Math.max(8, Math.min(h - 8, y))]), '#c9583c'); } jet(c, w / 2, 134, 1.9, 0.5, '#f0e2bc'); box(c, 8, 12, w - 16, 36, '#24454c'); text(c, 'AIR CIRCUS', w / 2, 38, `bold 26px ${SERIF}`, '#f0e2bc'); box(c, 8, h - 58, w - 16, 48, '#24454c'); text(c, 'SUNDAY 3 PM', w / 2, h - 36, `bold 18px ${SERIF}`, '#f0e2bc'); text(c, 'daring pilots', w / 2, h - 18, `italic 16px ${SERIF}`, '#e0b93e'); },
    crate(c, w, h) { box(c, 0, 0, w, h, '#a97c4c'); for (let i = 0; i < 12; i++) line(c, [[0, i * 9], [w, i * 9 + 3]], 'rgba(80,50,24,0.25)', 1.4); text(c, 'ORANGES', w / 2, 40, `bold 30px ${SANS}`, 'rgba(40,24,14,0.85)'); disc(c, 48, 68, 17, '#d9782a'); disc(c, 82, 70, 17, '#e08a34'); disc(c, 114, 68, 17, '#d9782a'); poly(c, [[82, 53], [96, 46], [100, 56]], '#4a7a3a'); },
    crate2(c, w, h) { box(c, 0, 0, w, h, '#9a7448'); for (let i = 0; i < 12; i++) line(c, [[0, i * 9], [w, i * 9 + 3]], 'rgba(80,50,24,0.25)', 1.4); c.fillStyle = 'rgba(40,24,14,0.85)'; star(c, 32, 50, 22); text(c, 'AIR MAIL', 104, 46, `bold 21px ${SANS}`, 'rgba(40,24,14,0.85)'); text(c, 'No. 27', 104, 72, `bold 20px ${SANS}`, 'rgba(40,24,14,0.85)'); },
    paris: sticker('#e8dcc0', '#2f5f7a', (c, w) => { poly(c, [[52, 14], [58, 56], [72, 84], [62, 84], [52, 66], [42, 84], [32, 84], [46, 56]], '#3a3230'); box(c, 40, 54, 24, 4, '#3a3230'); text(c, 'PARIS', w / 2, 97, `bold 13px ${SANS}`, '#a8332a'); }),
    roma: sticker('#d98a3a', '#7a2d22', (c, w) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { box(c, 20 + i * 13, 34 + j * 20, 11, 18, '#f0dfb8'); disc(c, 25.5 + i * 13, 44 + j * 20, 3.6, '#7a2d22', 6); } text(c, 'ROMA', w / 2, 92, `bold 16px ${SANS}`, '#fff4dc'); }),
    liner: sticker('#9cc4d0', '#1d3a4a', (c, w) => { poly(c, [[18, 58], [88, 58], [76, 76], [28, 76]], '#1d3a4a'); box(c, 32, 46, 42, 12, '#f4efe0'); for (const x of [38, 52, 66]) box(c, x, 26, 7, 20, '#c0412f'); text(c, 'S.S. MEWA', w / 2, 92, `bold 11px ${SANS}`, '#1d3a4a'); }),
    air: sticker('#2f5f8a', '#e0b93e', (c, w) => { jet(c, w / 2, 48, 1, 0.8, '#f4efe0'); text(c, 'BY AIR', w / 2, 92, `bold 13px ${SANS}`, '#e0b93e'); }),
    photo0: photo((c, w) => { jet(c, w / 2, 48, 1, 0.3, SEPIA); for (let i = 0; i < 3; i++) disc(c, 20 + i * 28, 76, 13, 'rgba(240,226,196,0.5)', 5); }),
    photo1: photo((c) => { for (const [x, s] of [[30, 1], [62, 0.8]]) { disc(c, x, 40, 9 * s, SEPIA); poly(c, [[x - 13 * s, 90], [x - 9 * s, 50], [x + 9 * s, 50], [x + 13 * s, 90]], SEPIA); } }),
    photo2: photo((c, w) => { poly(c, [[14, 52], [w / 2, 22], [w - 14, 52]], SEPIA); box(c, 22, 52, 52, 34, '#7a5c3c'); box(c, 42, 62, 13, 24, SEPIA); disc(c, 48, 42, 5, '#d8bf94'); }),
    photo3: photo((c, w) => { disc(c, w / 2, 58, 23, SEPIA, 19); disc(c, w / 2, 36, 14, SEPIA); for (const s of [-1, 1]) { poly(c, [[w / 2 + s * 4, 28], [w / 2 + s * 15, 12], [w / 2 + s * 14, 34]], SEPIA); disc(c, w / 2 + s * 5, 35, 2.4, '#e8d8b4'); } }),
    fragile(c, w, h) { box(c, 0, 0, w, h, '#f0e8d4'); box(c, 4, 4, w - 8, h - 8, '#c0341f'); text(c, 'FRAGILE', w / 2 - 14, 50, `bold 30px ${SANS}`, '#f0e8d4'); poly(c, [[146, 20], [166, 20], [162, 40], [150, 40]], '#f0e8d4'); box(c, 154.5, 40, 3, 16, '#f0e8d4'); box(c, 148, 56, 16, 4, '#f0e8d4'); },
    xmas(c, w, h) { old(c, w, h, '#efe6cf'); poly(c, [[34, 10], [56, 66], [12, 66]], '#3a7a4a'); c.fillStyle = '#e0b93e'; star(c, 34, 12, 8); text(c, 'Xmas', 116, 50, `italic bold 32px ${SERIF}`, '#a8332a'); },
    toys(c, w, h) { old(c, w, h, '#efe6cf'); disc(c, 34, 42, 18, '#b07b4a'); for (const s of [-1, 1]) { disc(c, 34 + s * 14, 24, 7, '#b07b4a'); disc(c, 34 + s * 6, 38, 2.4, '#1c1410'); } disc(c, 34, 48, 6, '#ecd5ae', 5); text(c, 'Toys', 116, 52, `italic bold 34px ${SERIF}`, '#2f5f7a'); },
    hole(c, w, h) { box(c, 0, 0, w, h, '#6a4a30'); disc(c, w / 2, 38, 32, '#3a2616', 34); box(c, 8, 38, 64, 42, '#3a2616'); disc(c, w / 2, 40, 27, '#0a0706', 30); box(c, 13, 40, 54, 40, '#0a0706'); },
    letter(c, w, h) { old(c, w, h, '#ece0c4'); line(c, [[2, 2], [w / 2, 54], [w - 2, 2]], 'rgba(90,60,30,0.6)', 2); for (let i = 0; i < 12; i++) { poly(c, [[i * 13, h], [i * 13 + 7, h], [i * 13 + 11, h - 8], [i * 13 + 4, h - 8]], i % 2 ? '#a8332a' : '#2f5f7a'); } disc(c, w / 2, 52, 11, '#a8332a'); c.fillStyle = '#d9685a'; star(c, w / 2, 52, 6); },
    glass(c, w, h) { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#7d8f8e'); g.addColorStop(0.5, '#c8d4d2'); g.addColorStop(1, '#6f8180'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) poly(c, [[i * 26 - 30, h], [i * 26 - 14, h], [i * 26 + 60, 0], [i * 26 + 44, 0]], 'rgba(255,255,255,0.14)'); speckle(c, w, h, stream(9), 90, ['rgba(60,50,40,0.3)', 'rgba(255,255,255,0.2)'], 1, 5); },
    jam(c, w, h) { box(c, 0, 0, w, h, '#f2ead6'); c.strokeStyle = '#a8332a'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); text(c, 'PLUM', w / 2, 36, `italic bold 24px ${SERIF}`, '#5a2f5f'); text(c, '1994', w / 2, 58, `16px ${SERIF}`, '#3a2718'); },
    face(c, w, h) { box(c, 0, 0, w, h, '#24454c'); c.fillStyle = '#e0b93e'; star(c, w / 2, h / 2, 40); c.strokeStyle = '#e0b93e'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); },
};
export function pasted(list, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) {
    const frame = new THREE.Matrix4().compose(new THREE.Vector3(x, groundLevel + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
    return (name, w, h, dx = 0, dy = 0, dz = 0, t = {}) => list.push({ name, w, h, m: new THREE.Matrix4().compose(new THREE.Vector3(dx, dy, dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')), new THREE.Vector3(1, 1, 1)).premultiply(frame) });
}
export function decals(list) {
    const map = tex(SIZE, SIZE, c => { for (const [name, paint] of Object.entries(PAINT)) { const [x, y, w, h] = CELLS[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); paint(c, w, h); c.restore(); } });
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3(), round = { clock: 1, record: 1, paris: 1, roma: 1, liner: 1, air: 1 };
    for (const { name, w, h, m } of list) {
        const [sx, sy, sw, sh] = CELLS[name]; n.set(0, 0, 1).transformDirection(m);
        const corner = (a, b) => { v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push((sx + 1.5 + a * (sw - 3)) / SIZE, 1 - (sy + 1.5 + (1 - b) * (sh - 3)) / SIZE); };
        if (round[name]) for (let i = 0; i < 28; i++) { corner(0.5, 0.5); for (const k of [i, i + 1]) corner(0.5 + 0.485 * Math.cos(k / 28 * TAU), 0.5 + 0.485 * Math.sin(k / 28 * TAU)); }
        else for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner(a, b);
    }
    const geo = new THREE.BufferGeometry(); for (const [k, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
}
