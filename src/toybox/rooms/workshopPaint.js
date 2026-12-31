/**
 * Everything painted in Grandpa's workshop. The pictures are small and repeat (their size follows the graphics level); what keeps them from
 * looking repeated is in the colours of the vertices (workshopShell.js) and in the flat pictures laid over them.
 *
 *   bricks(), concrete(), pegboard(), grit(), meadow(), orchard()   a texture each
 *   stuck(list, x, y, z, turn)   a placer for flat pictures on one turned piece: (name, w, h, dx, dy, dz, turn). A picture faces +z before it is turned
 *   pictures(list)               one mesh of all of them out of one sheet; the names are those of PICS
 * The colours come out as they are painted here (NoColorSpace: core/scene.js writes linear colours out unchanged). Nothing three.js is built when
 * this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { canvasTexture, speckle, stream } from '../../world/roomKit.js';

const TAU = Math.PI * 2, SCALE = { high: 1, medium: 0.72 };
const tex = (w, h, paint, repeat) => { const k = SCALE[quality().name] ?? 0.5, t = canvasTexture(Math.round(w * k), Math.round(h * k), c => { c.scale(k, k); paint(c, w, h); }, repeat); t.colorSpace = THREE.NoColorSpace; return t; };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const text = (c, s, x, y, font, color, align = 'center') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
const ring = (c, x, y, r, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
const SERIF = 'Georgia, serif', SANS = 'Arial, sans-serif';

// --- Surfaces ---------------------------------------------------------------------------------------------------------------
/** Four bricks by eight courses under many coats of whitewash: pale, since the wall's colour is in its vertices. 330 × 220 units. */
export const bricks = () => tex(768, 512, (c, w, h) => {
    const r = stream(51), bw = w / 4, bh = h / 8; box(c, 0, 0, w, h, '#b9b1a3');
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) {
        const x0 = (i + (j % 2) / 2) * bw + r(-2, 2), y0 = j * bh + r(-1, 1), tone = r(83, 95), bare = r() < 0.07, a = r(-0.008, 0.008), chip = [r(0, bw), r(6, 20), r()];
        for (const x of [x0, x0 - w]) {
            c.save(); c.translate(x + bw / 2, y0 + bh / 2); c.rotate(a); c.translate(-bw / 2, -bh / 2);
            c.beginPath(); c.roundRect(5, 5, bw - 9, bh - 8, 5); c.fillStyle = 'rgba(70,56,44,0.55)'; c.fill();
            c.beginPath(); c.roundRect(4, 3, bw - 9, bh - 9, 5); c.fillStyle = bare ? `hsl(20, 27%, ${tone - 15}%)` : `hsl(40, ${bare ? 40 : 15}%, ${tone}%)`; c.fill(); c.clip();
            box(c, 0, 3, bw, 3, 'rgba(255,255,255,0.5)'); box(c, 0, bh - 12, bw, 6, 'rgba(90,72,54,0.2)');
            if (!bare && chip[2] < 0.3) { disc(c, chip[0], bh - 8, chip[1], '#b98a70', chip[1] * 0.5); disc(c, chip[0] + 1, bh - 6, chip[1] - 3, '#a87558', chip[1] * 0.36); }
            c.restore();
        }
    }
    for (let i = 0; i < 90; i++) { const x = r(0, w), y = r(0, h); line(c, [[x, y], [x + r(-3, 3), y + r(14, 60)]], `rgba(255,255,250,${r(0.05, 0.2)})`, r(2, 7)); } // the brush went up and down
    speckle(c, w, h, r, 1500, ['rgba(255,255,255,0.2)', 'rgba(80,60,40,0.12)'], 0.6, 2);
}, [1, 1]);
/** A floor of poured concrete, polished by boots. 300 units. */
export const concrete = () => tex(640, 640, (c, w, h) => {
    const r = stream(52); box(c, 0, 0, w, h, '#d6d0c5');
    for (let i = 0; i < 60; i++) { const x = r(0, w), y = r(0, h), q = r(30, 110), col = i % 2 ? '255,252,244' : '96,84,72', k = r(0.05, 0.13); for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) { const g = c.createRadialGradient(x + a, y + b, 0, x + a, y + b, q); g.addColorStop(0, `rgba(${col},${k})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x + a - q, y + b - q, 2 * q, 2 * q); } }
    speckle(c, w, h, r, 5200, ['rgba(255,252,240,0.4)', 'rgba(70,60,52,0.26)', 'rgba(150,120,90,0.3)'], 0.5, 1.9); speckle(c, w, h, r, 110, ['#9c948a', '#b7a892', '#8d8a86'], 2, 4.5);
    for (let i = 0; i < 34; i++) { const x = r(0, w - 90), y = r(0, h - 20), l = r(16, 90); line(c, [[x, y], [x + l, y + r(-12, 12)]], `rgba(${i % 2 ? '255,255,250' : '60,50,44'},${r(0.1, 0.26)})`, r(0.6, 1.4)); }
}, [1, 1]);
/** Four holes of the tool board, 32 units. */
export const pegboard = () => tex(128, 128, (c, w) => { const r = stream(53); box(c, 0, 0, w, w, '#c49a68'); for (let i = 0; i < 500; i++) box(c, r(0, w), r(0, w), r(2, 9), 1, i % 2 ? 'rgba(255,230,190,0.16)' : 'rgba(90,54,24,0.14)'); for (const x of [32, 96]) for (const y of [32, 96]) { disc(c, x + 1, y + 1.6, 9, 'rgba(255,236,200,0.55)'); disc(c, x, y, 8.4, '#3e2a1a'); } }, [1, 1]);
/** Card, rubber, clay, moss: nearly white and grainy, to be multiplied by the colours of the vertices. */
export const grit = () => tex(256, 256, (c, w, h) => { const r = stream(54); box(c, 0, 0, w, h, '#efece6'); speckle(c, w, h, r, 2600, ['rgba(50,40,34,0.09)', 'rgba(255,255,255,0.3)', 'rgba(80,62,52,0.07)'], 0.5, 2.4); }, [1, 1]);

/** What somebody small has painted on the table's boards: meadows, a pond, a road, a field. 1000 × 540 units; the finer grain is added in the shader. */
export const ROAD = [[-262, 92], [-60, 142, -40, -122, 246, 62]], POND = [150, -62, 84, 38];
export const meadow = () => tex(1024, 553, (c, w, h) => {
    const r = stream(55), k = w / 1000, X = x => (x + 500) * k, Y = z => (z + 270) * k; box(c, 0, 0, w, h, '#7b9c56');
    for (let i = 0; i < 240; i++) { const x = r(0, w), y = r(0, h), q = r(30, 120), g = c.createRadialGradient(x, y, 0, x, y, q), col = ['138,166,84', '88,126,68', '160,166,94', '98,138,80'][i % 4]; g.addColorStop(0, `rgba(${col},0.4)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
    const field = (x, z, a, w2, h2, one, two) => { c.save(); c.translate(X(x), Y(z)); c.rotate(a); box(c, -w2 * k / 2 - 3, -h2 * k / 2 - 3, w2 * k + 6, h2 * k + 6, '#6f8f45'); box(c, -w2 * k / 2, -h2 * k / 2, w2 * k, h2 * k, one); for (let y = -h2 * k / 2 + 4; y < h2 * k / 2; y += 9) { box(c, -w2 * k / 2, y, w2 * k, 4, two); } c.restore(); };
    field(432, -176, 0.05, 92, 150, '#d9b45a', '#c49a42'); field(-420, 214, -0.04, 120, 84, '#8d6844', '#745234'); field(20, 224, 0.02, 220, 60, '#a8bd5c', '#8faa4c'); field(-20, -232, 0, 250, 50, '#d3bf6c', '#bfa652');
    // The pond with its sandy shore; reeds are models
    c.save(); c.translate(X(POND[0]), Y(POND[1])); c.rotate(0.12); disc(c, 0, 0, (POND[2] + 11) * k, '#d8c690', (POND[3] + 10) * k); disc(c, 0, 0, POND[2] * k, '#4f93a4', POND[3] * k); disc(c, 0, -2, (POND[2] - 12) * k, '#3f7f96', (POND[3] - 10) * k); c.restore();
    c.lineCap = 'round'; for (const [col, l, d] of [['#cdbb86', 48, []], ['#8b867e', 39, []], ['#7d7871', 33, []], ['#f0e6c8', 2.6, [16, 14]]]) { c.strokeStyle = col; c.lineWidth = l * k * 0.86; c.setLineDash(d); c.beginPath(); c.moveTo(X(ROAD[0][0]), Y(ROAD[0][1])); const q = ROAD[1]; c.bezierCurveTo(X(q[0]), Y(q[1]), X(q[2]), Y(q[3]), X(q[4]), Y(q[5])); c.stroke(); } c.setLineDash([]);
    for (const [x0, z0, x1, z1] of [[-150, 98, -168, 28], [90, -4, 44, 66], [160, 24, 196, 108]]) line(c, [[X(x0), Y(z0)], [X((x0 + x1) / 2 + 5), Y((z0 + z1) / 2)], [X(x1), Y(z1)]], '#cdbb86', 9 * k); // paths to the doors
    for (let i = 0; i < 700; i++) { const x = r(0, w), y = r(0, h); disc(c, x, y, r(1, 2.4), ['#f4efe0', '#e8c94a', '#d9695a', '#6f9a48', '#a9c46a'][i % 5]); }
    for (let i = 0; i < 14; i++) { const x = i % 2 ? r(0, 26) : r(0, w), y = i % 2 ? r(0, h) : i % 4 ? h - r(0, 14) : r(0, 14); disc(c, x, y, r(6, 18), '#c9a26c', r(4, 11)); } // bare board where the paint has gone at the edge
}, null);
/** The garden behind the window with the sun going down in it. */
export const orchard = () => tex(640, 512, (c, w, h) => {
    const r = stream(56), g = c.createLinearGradient(0, 0, 0, h * 0.7); g.addColorStop(0, '#9fc0d0'); g.addColorStop(0.4, '#f0d6a0'); g.addColorStop(0.8, '#ffc873'); g.addColorStop(1, '#ffae5c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const s = c.createRadialGradient(w * 0.6, h * 0.36, 4, w * 0.6, h * 0.36, 240); s.addColorStop(0, '#fffdf0'); s.addColorStop(0.12, '#fff2c4'); s.addColorStop(0.4, 'rgba(255,220,140,0.5)'); s.addColorStop(1, 'rgba(255,210,130,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) line(c, [[r(0, w), r(20, 130)], [r(0, w), r(20, 130)]].map((p, j, a) => (j ? [a[0][0] + r(60, 160), a[0][1] + r(-5, 5)] : p)), 'rgba(255,244,220,0.45)', r(4, 11));
    const hill = (y, a, color, ph) => { const pts = [[0, h]]; for (let x = 0; x <= w; x += 16) pts.push([x, y + Math.sin(x / 90 + ph) * a + Math.sin(x / 37 + ph) * a * 0.3]); pts.push([w, h]); poly(c, pts, color); };
    hill(h * 0.58, 12, '#c3a878', 1); hill(h * 0.63, 14, '#9ea264', 3); for (let i = 0; i < 26; i++) disc(c, r(0, w), h * 0.62 + r(-6, 10), r(6, 16), ['#7f8f52', '#8c9654'][i % 2], r(7, 14)); hill(h * 0.7, 8, '#86994f', 5);
    box(c, w * 0.12, h * 0.6, 64, 34, '#e6d3b0'); poly(c, [[w * 0.12 - 8, h * 0.6], [w * 0.12 + 32, h * 0.54], [w * 0.12 + 72, h * 0.6]], '#a8563c'); for (const x of [10, 40]) box(c, w * 0.12 + x, h * 0.62, 11, 11, '#ffdf8a');
    for (const [x, q] of [[60, 74], [250, 62], [400, 80], [570, 70]]) { line(c, [[x, h * 0.98], [x + 3, h * 0.72]], '#5a4430', 13); for (let i = 0; i < 60; i++) { const a = r(0, TAU), d = q * Math.sqrt(r()); disc(c, x + Math.cos(a) * d, h * 0.68 + Math.sin(a) * d * 0.7, r(8, 17), ['#5f7a3c', '#74903f', '#8fa348', '#b3b054'][Math.floor(r(0, 4))]); } for (let i = 0; i < 12; i++) disc(c, x + r(-q, q) * 0.7, h * 0.68 + r(-q, q) * 0.5, 4.4, '#d8553a'); }
    for (let i = 0; i < 420; i++) { const x = r(0, w), y = r(h * 0.88, h); line(c, [[x, y + 18], [x + r(-5, 5), y - r(4, 16)]], ['#5f7d3a', '#7d9644', '#a2aa52'][i % 3], 2); }
});

// --- Flat pictures ------------------------------------------------------------------------------------------------------------
const aged = (c, w, h, color = '#ece0c4') => { box(c, 0, 0, w, h, color); const g = c.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, 'rgba(120,80,40,0)'); g.addColorStop(1, 'rgba(110,70,34,0.34)'); c.fillStyle = g; c.fillRect(0, 0, w, h); };
const tag = (words, ink = '#3a2a1e', bg = '#efe4c8') => (c, w, h) => { aged(c, w, h, bg); c.strokeStyle = ink; c.lineWidth = 2.4; c.strokeRect(5, 5, w - 10, h - 10); text(c, words, w / 2, h * 0.67, `bold ${Math.min(h * 0.46, w * 1.5 / words.length)}px ${SERIF}`, ink); };
const locomotive = (c, color, wheels, w = 3) => { // from the side, about 200 × 90
    const L = pts => line(c, pts, color, w); L([[20, 62], [20, 30], [66, 30], [66, 62]]); L([[12, 28], [74, 28]]); L([[66, 36], [150, 36], [158, 48], [150, 60], [66, 60]]); L([[130, 36], [128, 12], [146, 12], [142, 36]]); L([[96, 36], [98, 26], [108, 26], [110, 36]]); L([[12, 66], [168, 66], [180, 84], [162, 84]]); L([[30, 38], [54, 38], [54, 50], [30, 50], [30, 38]]);
    for (const [x, q] of [[40, 17], [82, 17], [126, 12], [152, 12]]) { ring(c, x, 88 - q, q, wheels, w); ring(c, x, 88 - q, 3, wheels, w); } L([[40, 74], [82, 74]]);
};
/** An irregular patch whose edge is `n` waves of `a`. */
const blob = (c, x, y, rx, ry, seed, color) => { const r = stream(seed), ph = [r(0, 6), r(0, 6), r(0, 6)]; poly(c, Array.from({ length: 60 }, (_, i) => { const t = i / 60 * TAU, k = 0.76 + 0.12 * Math.sin(t * 3 + ph[0]) + 0.08 * Math.sin(t * 7 + ph[1]) + 0.04 * Math.sin(t * 13 + ph[2]); return [x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k]; }), color); };
const soft = (c, w, h, color, k) => { c.save(); c.scale(1, h / w); const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, `rgba(${color},${k})`); g.addColorStop(0.55, `rgba(${color},${k * 0.6})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(0, 0, w, w); c.restore(); };
/** [w, h, paint] each; they find their own places on the sheet. */
const PICS = {
    clock: [200, 200, (c, w) => { const m = w / 2; disc(c, m, m, m - 1, '#f4ecd6'); disc(c, m, m, 52, '#ece0c0'); for (let i = 0; i < 60; i++) { const a = i * TAU / 60, q = i % 5 ? 88 : 82; line(c, [[m + Math.sin(a) * q, m - Math.cos(a) * q], [m + Math.sin(a) * 94, m - Math.cos(a) * 94]], '#2a211a', i % 5 ? 1.4 : 4); } c.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i * TAU / 12; text(c, String(i), m + Math.sin(a) * 68, m - Math.cos(a) * 68 + 2, `bold 22px ${SANS}`, '#2a211a'); } c.textBaseline = 'alphabetic'; text(c, 'RAILWAY TIME', m, m + 34, `bold 9px ${SANS}`, '#a8332a'); }],
    poster: [230, 330, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1f4256'); g.addColorStop(0.55, '#e2874a'); g.addColorStop(0.72, '#f4c878'); c.fillStyle = g; c.fillRect(0, 0, w, h); disc(c, w / 2, 176, 46, '#fbe3a6'); poly(c, [[0, 236], [60, 176], [110, 222], [168, 160], [w, 226], [w, h], [0, h]], '#355b58'); poly(c, [[0, 262], [w, 236], [w, h], [0, h]], '#24443f'); poly(c, [[70, 330], [108, 236], [124, 236], [176, 330]], '#c9b48c'); for (let i = 0; i < 8; i++) box(c, 112 - i * i * 0.8, 240 + i * i * 1.5, 8 + i * i * 1.7, 3 + i * 0.6, '#6a4a30'); c.save(); c.translate(70, 180); c.scale(0.62, 0.62); disc(c, 74, 74, 52, '#1c2226'); disc(c, 74, 74, 42, '#3a464c'); disc(c, 74, 74, 9, '#d9ae5a'); disc(c, 74, 28, 11, '#fff3c4'); box(c, 60, -6, 28, 30, '#1c2226'); box(c, 14, 118, 120, 14, '#b23a2c'); for (let i = 0; i < 7; i++) line(c, [[22 + i * 17, 132], [30 + i * 15, 154]], '#b23a2c', 6); c.restore(); for (let i = 0; i < 7; i++) disc(c, 118 + i * 13, 158 - i * 15, 13 + i * 3.4, `rgba(244,232,210,${0.75 - i * 0.08})`); text(c, 'NIGHT', w / 2, 46, `bold 44px ${SERIF}`, '#f6e6bf'); text(c, 'EXPRESS', w / 2, 86, `bold 38px ${SERIF}`, '#f6e6bf'); box(c, 0, h - 34, w, 34, '#b23a2c'); text(c, 'MOUNTAINS TO SEA BY MORNING', w / 2, h - 12, `bold 12px ${SANS}`, '#f6e6bf'); c.strokeStyle = '#f0e2c0'; c.lineWidth = 9; c.strokeRect(3, 3, w - 6, h - 6); }],
    plan: [300, 206, (c, w, h) => { box(c, 0, 0, w, h, '#2f5f8a'); for (let i = 0; i < 20; i++) { box(c, i * 16, 0, 1, h, 'rgba(255,255,255,0.12)'); if (i < 13) box(c, 0, i * 16, w, 1, 'rgba(255,255,255,0.12)'); } c.save(); c.translate(40, 36); locomotive(c, '#e8f2f8', '#e8f2f8', 2); c.restore(); line(c, [[50, 144], [222, 144]], '#e8f2f8', 1.4); for (const x of [50, 222]) line(c, [[x, 138], [x, 150]], '#e8f2f8', 1.4); text(c, '78', 136, 160, `italic 14px ${SERIF}`, '#e8f2f8'); ring(c, 256, 66, 24, '#e8f2f8', 1.6); ring(c, 256, 66, 8, '#e8f2f8', 1.6); for (let i = 0; i < 6; i++) line(c, [[256 + Math.cos(i) * 8, 66 + Math.sin(i) * 8], [256 + Math.cos(i) * 24, 66 + Math.sin(i) * 24]], '#e8f2f8', 1.4); c.strokeStyle = '#e8f2f8'; c.strokeRect(8, 8, w - 16, h - 16); text(c, 'ENGINE No. 7', 70, 188, `bold 13px ${SANS}`, '#e8f2f8'); text(c, 'for the table', 230, 188, `italic 13px ${SERIF}`, '#e8f2f8'); }],
    kid: [190, 150, (c, w, h) => { box(c, 0, 0, w, h, '#f6f1e4'); box(c, 0, 116, w, 34, '#8fbf5a'); disc(c, 162, 26, 16, '#f6cf3a'); for (let i = 0; i < 8; i++) line(c, [[162 + Math.cos(i * 0.8) * 20, 26 + Math.sin(i * 0.8) * 20], [162 + Math.cos(i * 0.8) * 29, 26 + Math.sin(i * 0.8) * 29]], '#f6cf3a', 3); for (const [x, q, col] of [[52, 1, '#3b6ea5'], [94, 0.62, '#d8413a']]) { disc(c, x, 118 - 62 * q, 13 * q + 3, '#f2c79c'); line(c, [[x, 118 - 46 * q], [x, 118 - 18 * q]], col, 11); line(c, [[x - 20 * q, 118 - 34 * q], [x + 20 * q, 118 - 34 * q]], col, 5); for (const s of [-1, 1]) line(c, [[x, 118 - 18 * q], [x + s * 9 * q, 120]], '#3a3a44', 5); } line(c, [[43, 62], [52, 66], [61, 62]], '#c9c4ba', 6); poly(c, [[126, 66], [164, 58], [150, 72], [168, 82], [130, 78]], '#e0503a'); line(c, [[112, 82], [128, 72]], '#555', 2); text(c, 'me and grandpa', 82, 142, `bold 16px 'Comic Sans MS', ${SANS}`, '#7a3a8a'); }],
    calendar: [130, 180, (c, w, h) => { box(c, 0, 0, w, h, '#f4eedd'); const g = c.createLinearGradient(0, 0, 0, 76); g.addColorStop(0, '#8fc0d6'); g.addColorStop(1, '#f2dca8'); c.fillStyle = g; c.fillRect(6, 6, w - 12, 72); poly(c, [[6, 78], [40, 40], [74, 66], [98, 34], [w - 6, 78]], '#5f8a5a'); box(c, 6, 84, w - 12, 20, '#b23a2c'); text(c, 'SEPTEMBER', w / 2, 99, `bold 14px ${SANS}`, '#fff'); for (let i = 0; i < 30; i++) { const x = 17 + (i + 2) % 7 * 16, y = 120 + Math.floor((i + 2) / 7) * 13; text(c, String(i + 1), x, y, `10px ${SANS}`, (i + 2) % 7 === 6 ? '#b23a2c' : '#3a332c'); if (i < 11) line(c, [[x - 5, y + 1], [x + 5, y - 8]], 'rgba(40,60,140,0.6)', 1.2); } ring(c, 97, 142, 8, '#d8413a', 2); }],
    photo: [120, 150, (c, w, h) => { box(c, 0, 0, w, h, '#d9c49c'); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d8c29a'); g.addColorStop(1, '#8a6e4a'); c.fillStyle = g; c.fillRect(0, 0, w, h); poly(c, [[14, 150], [22, 100], [98, 100], [108, 150]], '#4a3a2a'); poly(c, [[44, 100], [60, 126], [76, 100]], '#e8d8b8'); disc(c, 60, 66, 25, '#cba27a', 30); poly(c, [[30, 54], [34, 32], [60, 24], [88, 34], [98, 52], [60, 46]], '#4a3a2a'); for (const s of [-1, 1]) { ring(c, 60 + s * 11, 64, 8, '#33281e', 2); disc(c, 60 + s * 11, 64, 2, '#33281e'); } poly(c, [[38, 80], [60, 74], [82, 80], [74, 90], [60, 84], [46, 90]], '#e8e0d0'); }],
    enamel: [220, 150, (c, w, h) => { c.fillStyle = '#1f4a78'; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 14); c.fill(); c.strokeStyle = '#f4efe0'; c.lineWidth = 5; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 9); c.stroke(); text(c, 'A PLACE', w / 2, 52, `bold 27px ${SANS}`, '#f4efe0'); text(c, 'FOR EVERYTHING', w / 2, 82, `bold 21px ${SANS}`, '#f4efe0'); text(c, 'and nothing in its place', w / 2, 116, `italic 17px ${SERIF}`, '#f2c84a'); for (const x of [16, w - 16]) for (const y of [16, h - 16]) disc(c, x, y, 3.4, '#8a5a3a'); }],
    dial: [180, 100, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffeebc'); g.addColorStop(1, '#e8bf72'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let j = 0; j < 3; j++) { for (let i = 0; i < 22; i++) box(c, 10 + i * 7.4, 14 + j * 28, 1.4, i % 4 ? 5 : 10, '#4a3018'); text(c, ['OSLO  ROMA  WARSAW', 'PARIS  LODZ  WIEN', 'LONDON  PRAHA'][j], w / 2, 36 + j * 28, `bold 10px ${SANS}`, j % 2 ? '#8a3a24' : '#4a3018'); } box(c, 112, 6, 3, h - 12, '#c0341f'); }],
    volt: [90, 90, (c, w) => { poly(c, [[w / 2, 3], [w - 3, w - 8], [3, w - 8]], '#1b1a18'); poly(c, [[w / 2, 15], [w - 14, w - 15], [14, w - 15]], '#f2c21e'); poly(c, [[50, 28], [35, 54], [45, 54], [39, 74], [58, 47], [47, 47]], '#1b1a18'); }],
    hazard: [160, 30, (c, w, h) => { box(c, 0, 0, w, h, '#e9b524'); for (let i = -1; i < 9; i++) poly(c, [[i * 22, h], [i * 22 + 11, h], [i * 22 + 25, 0], [i * 22 + 14, 0]], '#26241f'); for (let i = 0; i < 14; i++) box(c, (i * 37) % w, (i * 13) % h, 5, 2, 'rgba(180,170,150,0.7)'); }],
    nails: [100, 44, tag('NAILS')], screws: [110, 44, tag('SCREWS')], nuts: [100, 44, tag('NUTS')], wire: [100, 44, tag('WIRE')], bits: [110, 44, tag('ODD BITS')], plugs: [100, 44, tag('PLUGS')], oil: [110, 60, tag('OIL', '#f0e2c0', '#7a2f24')], cider: [110, 60, tag('CIDER', '#5a3a1a', '#f0dca0')],
    varnish: [150, 80, (c, w, h) => { box(c, 0, 0, w, h, '#f0b93a'); box(c, 0, 12, w, 8, '#8a4a24'); box(c, 0, h - 20, w, 8, '#8a4a24'); text(c, 'VARNISH', w / 2, 51, `bold 28px ${SERIF}`, '#5a2f1a'); }],
    glue: [90, 70, (c, w, h) => { box(c, 0, 0, w, h, '#f6d34a'); text(c, 'WOOD', w / 2, 30, `bold 22px ${SANS}`, '#a8332a'); text(c, 'GLUE', w / 2, 54, `bold 24px ${SANS}`, '#a8332a'); }],
    paintA: [180, 76, (c, w, h) => { box(c, 0, 0, w, h, '#f4efe0'); box(c, 0, 0, w, 24, '#2f6ab0'); text(c, 'SEA BLUE', w / 2, 56, `bold 30px ${SERIF}`, '#2f6ab0'); }], paintB: [180, 76, (c, w, h) => { box(c, 0, 0, w, h, '#f4efe0'); box(c, 0, 0, w, 24, '#c0392c'); text(c, 'BARN RED', w / 2, 56, `bold 30px ${SERIF}`, '#c0392c'); }],
    saw: [130, 50, (c, w, h) => { box(c, 0, 0, w, h, '#ead9a8'); c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); text(c, 'OLD FAITHFUL', w / 2, 25, `bold 15px ${SERIF}`, '#3a2a1a'); text(c, 'band saw 1961', w / 2, 40, `italic 11px ${SERIF}`, '#8a3a24'); }],
    seven: [64, 64, (c, w) => { disc(c, 32, 32, 31, '#d9ae5a'); disc(c, 32, 32, 26, '#7a2420'); text(c, '7', w / 2, 47, `bold 42px ${SERIF}`, '#f4e2b0'); }],
    station: [140, 34, (c, w, h) => { box(c, 0, 0, w, h, '#f4efe0'); box(c, 3, 3, w - 6, h - 6, '#24503f'); text(c, 'LITTLE OAKS', w / 2, 24, `bold 17px ${SANS}`, '#f4efe0'); }],
    news: [170, 120, (c, w, h) => { aged(c, w, h, '#ddd3ba'); text(c, 'THE EVENING KITE', w / 2, 20, `bold 15px ${SERIF}`, '#2a2622'); box(c, 6, 26, w - 12, 1.6, '#2a2622'); box(c, 8, 34, 70, 48, '#8a8478'); for (let y = 36; y < h - 6; y += 6) for (const x of y < 86 ? [88, 128] : [8, 48, 88, 128]) box(c, x, y, 34, 2, 'rgba(42,38,34,0.6)'); }],
    ruler: [240, 22, (c, w, h) => { box(c, 0, 0, w, h, '#e6c46a'); for (let i = 0; i < 48; i++) box(c, 3 + i * 5, 0, 1, i % 10 ? i % 5 ? 6 : 9 : 14, '#3a2a1a'); }],
    plate: [150, 50, (c, w, h) => { c.fillStyle = '#e8e4d8'; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, 7); c.fill(); c.strokeStyle = '#2a2826'; c.lineWidth = 3; c.stroke(); text(c, 'TOY 1961', w / 2, 36, `bold 29px ${SANS}`, '#2a2826'); }],
    outline: [120, 200, (c) => { c.setLineDash([]); const L = p => line(c, p, 'rgba(250,240,214,0.85)', 4); L([[52, 60], [52, 188], [70, 188], [70, 60]]); L([[24, 56], [24, 20], [92, 20], [108, 38], [92, 56], [24, 56]]); }],
    face: [150, 60, (c, w, h) => { box(c, 0, 0, w, h, '#20303a'); for (let i = 0; i < 4; i++) box(c, 12 + i * 21, 18, 15, 24, '#6fe08a'); text(c, 'CHARGE', 118, 36, `bold 13px ${SANS}`, '#e9b524'); }],
    peelA: [220, 150, (c, w, h) => { blob(c, w / 2, h / 2, w * 0.52, h * 0.52, 3, '#e4dcc8'); c.save(); c.globalCompositeOperation = 'source-atop'; c.translate(4, 4); blob(c, w / 2, h / 2, w * 0.47, h * 0.46, 3, '#a4633f'); for (let j = 0; j < 7; j++) { box(c, 0, j * 24, w, 4, '#8f8172'); for (let i = 0; i < 5; i++) box(c, i * 74 + j % 2 * 37, j * 24, 4, 24, '#8f8172'); } c.restore(); }],
    peelB: [150, 190, (c, w, h) => { blob(c, w / 2, h / 2, w * 0.52, h * 0.52, 8, '#e9e1cd'); c.save(); c.globalCompositeOperation = 'source-atop'; c.translate(3, 4); blob(c, w / 2, h / 2, w * 0.45, h * 0.47, 8, '#9d5d3c'); for (let j = 0; j < 9; j++) { box(c, 0, j * 24, w, 4, '#8f8172'); for (let i = 0; i < 3; i++) box(c, i * 74 + j % 2 * 37, j * 24, 4, 24, '#8f8172'); } c.restore(); }],
    grease: [200, 170, (c, w, h) => { soft(c, w, h, '34,26,24', 0.75); blob(c, 90, 80, 44, 34, 4, 'rgba(24,18,18,0.5)'); disc(c, 160, 130, 8, 'rgba(24,18,18,0.5)'); disc(c, 40, 140, 5, 'rgba(24,18,18,0.5)'); }],
    sawdust: [240, 200, (c, w, h) => { soft(c, w, h, '224,184,120', 0.75); const r = stream(5); for (let i = 0; i < 900; i++) { const a = r(0, TAU), d = Math.sqrt(r()) * 0.47; box(c, w / 2 + Math.cos(a) * d * w, h / 2 + Math.sin(a) * d * h, r(1, 4), r(1, 2.4), i % 2 ? '#f2d8a4' : '#b98a50'); } }],
    crack: [260, 120, (c, w, h) => { const r = stream(9), go = (x, y, a, n, l) => { const p = [[x, y]]; for (let i = 0; i < n; i++) { a += r(-0.5, 0.5); p.push([x += Math.cos(a) * 15, y += Math.sin(a) * 11]); if (l && r() < 0.24) go(x, y, a + r(-1.2, 1.2), 4, 0); } line(c, p, 'rgba(56,46,40,0.8)', l ? 2.6 : 1.4); }; go(8, h / 2, 0, 16, 1); }],
    boot: [70, 150, (c, w) => { c.globalAlpha = 0.36; disc(c, w / 2, 46, 24, '#5a4a3c', 40); disc(c, w / 2 + 2, 122, 18, '#5a4a3c', 20); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1; for (let i = 0; i < 12; i++) box(c, 0, 8 + i * 11, w, 3.4, '#000'); }],
};
let sheet = null;
/** Rows of pictures, the tallest first. */
function layout() {
    if (sheet) return sheet;
    const W = 1024, at = {}; let x = 0, y = 0, row = 0;
    for (const [name, [w, h]] of Object.entries(PICS).sort((a, b) => b[1][1] - a[1][1])) { if (x + w + 4 > W) { x = 0; y += row + 4; row = 0; } at[name] = [x + 2, y + 2, w, h]; x += w + 4; row = Math.max(row, h); }
    return (sheet = { at, W, H: Math.ceil((y + row + 4) / 64) * 64 });
}
export function stuck(list, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) {
    const one = new THREE.Vector3(1, 1, 1), frame = new THREE.Matrix4().compose(new THREE.Vector3(x, groundLevel + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), one);
    return (name, w, h, dx = 0, dy = 0, dz = 0, t = {}) => list.push({ name, w, h, bend: t.bend ?? 0, m: new THREE.Matrix4().compose(new THREE.Vector3(dx, dy, dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')), one).premultiply(frame) });
}
/** `bend`: the radius of the tin a label is wrapped round, its axis upright behind the picture. */
export function pictures(list) {
    const { at, W, H } = layout(), map = tex(W, H, c => { for (const [name, [w, h, paint]] of Object.entries(PICS)) { const [x, y] = at[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); paint(c, w, h); c.restore(); } });
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const { name, w, h, m, bend } of list) {
        const [sx, sy, sw, sh] = at[name], cols = bend ? 8 : 1;
        const corner = (a, b) => { const q = bend ? (a - 0.5) * w / bend : 0; v.set(bend ? Math.sin(q) * bend : (a - 0.5) * w, (b - 0.5) * h, bend ? (Math.cos(q) - 1) * bend : 0).applyMatrix4(m); n.set(Math.sin(q), 0, Math.cos(q)).transformDirection(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push((sx + 0.5 + a * (sw - 1)) / W, 1 - (sy + 0.5 + (1 - b) * (sh - 1)) / H); };
        for (let i = 0; i < cols; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner((i + a) / cols, b);
    }
    const geo = new THREE.BufferGeometry(); for (const [k, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); mesh.receiveShadow = true;
    return mesh;
}
