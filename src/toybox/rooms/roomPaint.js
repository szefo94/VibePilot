/**
 * Everything painted in the attic bedroom (roomLook.js, roomThings.js).
 *
 *   floorboards(), wallpaper(), ceilingBoards(), rug(), fields(), clouds(), branch(), sunPatch()   a texture each
 *   decals(list)    one mesh of flat pictures out of one sheet: { name, at: [x, y from the floor, z], w, h, rx, ry, rz }, facing +z before they
 *                   are turned. The names are CELLS below; LETTERS are the faces of the building blocks
 */
import { groundLevel } from '../../config.js';
import { canvasTexture, speckle, star, stream } from '../../world/roomKit.js';

const TAU = Math.PI * 2, F = groundLevel;
const line = (c, pts, color, w = 4) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const disc = (c, x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
/** Whatever `paint` draws, blurred by `soft` pixels and in one colour: only its shadow falls on the canvas (Safari has no canvas filters). */
const softly = (c, soft, color, paint) => { c.save(); c.shadowColor = color; c.shadowBlur = soft * 2; c.shadowOffsetX = 4000; c.translate(-4000, 0); c.fillStyle = '#000'; paint(); c.restore(); };
const shade = (c, w, h, stops, turn = false) => { const g = c.createLinearGradient(0, 0, turn ? w : 0, turn ? 0 : h); for (const [at, color] of stops) g.addColorStop(at, color); c.fillStyle = g; c.fillRect(0, 0, w, h); };

// --- The shell ------------------------------------------------------------------------------------------------------------
/** The whole floor in one picture, 900 × 1300 units: no two boards alike, dark where furniture stands and along the walls. */
export const floorboards = () => canvasTexture(1440, 2080, (c, w, h) => {
    const r = stream(11), k = w / 900, X = x => (x + 450) * k, Z = z => (z + 650) * k, N = 15, bw = w / N;
    for (let i = 0; i < N; i++) for (let y = -r(0, 500); y < h;) {
        const len = r(420, 900), x = i * bw, tone = r(-5, 5);
        c.save(); c.beginPath(); c.rect(x, y, bw, len); c.clip();
        box(c, x, y, bw, len, `hsl(${r(25, 33)}, ${r(34, 42)}%, ${66 + tone}%)`);
        for (let g = 0; g < 16; g++) { const gx = x + r(0, bw), a = r(-9, 9); c.strokeStyle = `rgba(${g % 3 ? '92,54,24' : '255,232,196'},${r(0.07, 0.22)})`; c.lineWidth = r(0.8, 3); c.beginPath(); c.moveTo(gx, y); c.bezierCurveTo(gx + a, y + len / 3, gx - a, y + len * 2 / 3, gx + a * 0.4, y + len); c.stroke(); }
        if (r() < 0.55) { const kx = x + r(22, bw - 22), ky = y + r(60, len - 60); for (let q = 7; q > 0; q--) { c.strokeStyle = `rgba(84,46,20,${0.5 - q * 0.055})`; c.lineWidth = 2; c.beginPath(); c.ellipse(kx, ky, q * 2.3, q * 5, 0, 0, TAU); c.stroke(); } disc(c, kx, ky, 4, 'rgba(66,34,14,0.7)', 7); }
        c.restore();
        for (const ny of [y + 9, y + len - 9]) for (const nx of [x + 16, x + bw - 16]) disc(c, nx, ny, 2.6, 'rgba(48,30,20,0.75)');
        box(c, x, y, bw, 3, 'rgba(46,24,10,0.75)'); y += len;
    }
    for (let i = 0; i < N; i++) { box(c, i * bw - 1.5, 0, 3.4, h, 'rgba(46,24,10,0.72)'); box(c, i * bw + 2, 0, 1.6, h, 'rgba(255,236,204,0.25)'); }
    for (let i = 0; i < 90; i++) { const x = r(0, w), y = r(0, h), a = r(0, TAU), l = r(10, 70); line(c, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], `rgba(255,240,216,${r(0.08, 0.24)})`, r(0.8, 2)); }
    speckle(c, w, h, r, 26, ['rgba(63,132,204,0.5)', 'rgba(226,73,60,0.5)', 'rgba(246,194,58,0.55)'], 1.4, 4.4); // paint that dripped
    // Hopscotch in chalk, in front of the window
    c.save(); c.translate(X(382), Z(118)); c.strokeStyle = 'rgba(255,255,255,0.62)'; c.fillStyle = 'rgba(255,255,255,0.62)'; c.lineWidth = 3.4; c.font = '34px "Comic Sans MS", sans-serif'; c.textAlign = 'center';
    [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3]].forEach(([a, b], i) => { c.strokeRect(a * 56 - 28 + r(-2, 2), b * 52 + r(-2, 2), 54, 50); c.fillText(i + 1, a * 56, b * 52 + 37); }); c.restore();
    const dim = (x0, z0, x1, z1, a) => softly(c, 16, `rgba(40,20,14,${a})`, () => c.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k));
    dim(-450, -650, -176, -236, 0.5); dim(-450, 186, -332, 594, 0.42); dim(-14, 486, 450, 650, 0.32); dim(-66, -425, 66, -235, 0.2);
    for (const [x, y, a, b, turn] of [[0, 0, 70, h, 1], [w, 0, -70, h, 1], [0, 0, w, 70, 0], [0, h, w, -70, 0]]) { const g = c.createLinearGradient(x, y, turn ? x + a : x, turn ? y : y + b); g.addColorStop(0, 'rgba(40,20,14,0.5)'); g.addColorStop(1, 'rgba(40,20,14,0)'); c.fillStyle = g; c.fillRect(Math.min(x, x + a), Math.min(y, y + b), Math.abs(a), Math.abs(b)); }
});

/** Above the panelling, 450 × 490 units: a pale sky with clouds, balloons and paper planes, all in chalky colours that stay behind the toys. */
export const wallpaper = () => canvasTexture(940, 1024, (c, w, h) => {
    const r = stream(12); box(c, 0, 0, w, h, '#a9cbd6');
    for (let i = 0; i < 3600; i++) box(c, r(0, w), r(0, h), 2, r(2, 9), i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(40,80,100,0.05)');
    const twice = (x, paint) => { for (const dx of [-w, 0, w]) if (x + dx > -160 && x + dx < w + 160) { c.save(); c.translate(x + dx, 0); paint(); c.restore(); } };
    const cloud = (x, y, s) => twice(x, () => { for (const [a, b, q] of [[-46, 6, 24], [-18, -10, 34], [20, -4, 30], [50, 8, 20]]) disc(c, a * s, y + b * s, q * s, '#cfe2e6'); box(c, -62 * s, y + 6 * s, 126 * s, 22 * s, '#cfe2e6'); disc(c, -62 * s, y + 17 * s, 11 * s, '#cfe2e6'); disc(c, 62 * s, y + 17 * s, 11 * s, '#cfe2e6'); });
    const balloon = (x, y, s, a, b) => twice(x, () => {
        c.translate(0, y); c.scale(s, s); c.globalAlpha = 0.5; disc(c, 0, 0, 44, a, 50); poly(c, [[-32, 34], [32, 34], [11, 66], [-11, 66]], a); disc(c, 0, 0, 16, b, 50); poly(c, [[-11, 40], [11, 40], [4, 66], [-4, 66]], b);
        line(c, [[-10, 66], [-8, 84]], '#8a7a6a', 2); line(c, [[10, 66], [8, 84]], '#8a7a6a', 2); box(c, -11, 84, 22, 15, '#a8875f');
    });
    const glider = (x, y, a, color) => twice(x, () => { c.translate(0, y); c.rotate(a); poly(c, [[60, 0], [-40, -26], [-22, 0], [-40, 26]], color); poly(c, [[60, 0], [-40, 26], [-22, 0]], 'rgba(60,90,110,0.25)'); for (let i = 0; i < 5; i++) line(c, [[-58 - i * 24, 5 * Math.sin(i)], [-68 - i * 24, 5 * Math.sin(i + 0.5)]], 'rgba(255,255,255,0.8)', 3); });
    cloud(160, 150, 1.15); cloud(650, 330, 1.35); cloud(300, 560, 1); cloud(860, 700, 1.2); cloud(120, 860, 1.3); cloud(560, 900, 0.9);
    balloon(470, 170, 1.15, '#d99a86', '#efe0c0'); balloon(110, 420, 0.9, '#d8bd7c', '#a8c4a0'); balloon(720, 560, 1.05, '#90b494', '#f0e2c4'); balloon(410, 780, 0.8, '#c08fa0', '#efe0c0');
    glider(820, 130, -0.3, '#f4eee0'); glider(520, 480, 0.2, '#f4eee0'); glider(230, 700, -0.24, '#f4eee0'); glider(800, 900, -0.15, '#f4eee0');
    c.fillStyle = '#f1e2b0'; for (let i = 0; i < 34; i++) star(c, r(12, w - 12), r(12, h - 12), r(4, 8));
    shade(c, w, h, [[0, 'rgba(50,40,50,0.34)'], [0.13, 'rgba(50,40,50,0)'], [0.9, 'rgba(50,40,50,0)'], [1, 'rgba(50,40,50,0.22)']]);
}, [1, 1]);

export const ceilingBoards = () => canvasTexture(512, 512, (c, w, h) => {
    const r = stream(13); for (let i = 0; i < 8; i++) { box(c, i * 64, 0, 64, h, `hsl(38, 40%, ${r(82, 88)}%)`); for (let g = 0; g < 7; g++) { const x = i * 64 + r(3, 61); line(c, [[x, 0], [x + r(-4, 4), h / 2], [x, h]], 'rgba(140,104,66,0.16)', r(1, 2.4)); } box(c, i * 64, 0, 3, h, 'rgba(84,56,32,0.6)'); box(c, i * 64 + 3, 0, 2, h, 'rgba(255,255,255,0.4)'); }
    c.fillStyle = '#d9efb4'; for (let i = 0; i < 13; i++) star(c, r(16, w - 16), r(16, h - 16), r(5, 11)); // the stars that glow at night
}, [1, 1]);

/** A round rug with a town on it. */
export const rug = () => canvasTexture(1400, 1400, (c, w) => {
    const m = w / 2, r = stream(14), k = w / 420, ring = (q, color) => disc(c, m, m, q * k, color), P = (a, q) => [m + Math.cos(a) * q * k, m + Math.sin(a) * q * k];
    ring(209, '#e8d7b2'); ring(204, '#c9604c'); ring(199, '#e8d7b2'); ring(196, '#84ae72');
    c.save(); c.beginPath(); c.arc(m, m, 195 * k, 0, TAU); c.clip();
    for (let i = 0; i < 46; i++) { const [x, y] = P(r(0, TAU), r(10, 195)); disc(c, x, y, r(30, 90), i % 2 ? 'rgba(150,196,120,0.4)' : 'rgba(96,146,92,0.3)'); }
    const ROAD = '#74767e', EDGE = '#ece4cf', spokes = [0.35, 1.9, 3.45, 5.05];
    for (const [q, color] of [[50, EDGE], [44, ROAD]]) { c.strokeStyle = color; c.lineWidth = q * k; c.beginPath(); c.arc(m, m, 145 * k, 0, TAU); c.stroke(); c.lineWidth = (q - 12) * k; for (const a of spokes) { c.beginPath(); c.moveTo(...P(a, 48)); c.lineTo(...P(a, 145)); c.stroke(); } c.lineWidth = (q - 16) * k; c.beginPath(); c.arc(m, m, 58 * k, 0, TAU); c.stroke(); }
    c.strokeStyle = '#f6f0dc'; c.lineWidth = 2.6 * k; c.setLineDash([12 * k, 9 * k]); c.beginPath(); c.arc(m, m, 145 * k, 0, TAU); c.stroke(); for (const a of spokes) { c.beginPath(); c.moveTo(...P(a, 76)); c.lineTo(...P(a, 122)); c.stroke(); } c.setLineDash([]);
    for (const a of [1.1, 2.7, 4.2, 5.9]) for (let i = -3; i <= 3; i++) line(c, [P(a + i * 0.036, 127), P(a + i * 0.036, 163)], '#f6f0dc', 3 * k); // zebra crossings
    ring(41, '#84ae72'); ring(35, '#e2d2a4'); ring(31, '#6fb2d6'); for (let i = 0; i < 12; i++) { const [x, y] = P(r(0, TAU), r(4, 26)); line(c, [[x - 14, y], [x, y - 5], [x + 14, y]], 'rgba(255,255,255,0.7)', 4); }
    const at = (a, q, paint) => { const [x, y] = P(a, q); c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.scale(k, k); paint(); c.restore(); };
    const house = (a, wall, roof, q = 98) => at(a, q, () => { box(c, -11, -6, 22, 17, wall); poly(c, [[-14, -6], [0, -18], [14, -6]], roof); box(c, -3, 2, 6, 9, '#6b4630'); box(c, -9, -2, 5, 5, '#8fd0e8'); box(c, 4.5, -2, 5, 5, '#8fd0e8'); });
    house(0.85, '#f1dfb8', '#c9503f'); house(1.42, '#e8b8a0', '#5f6f9a'); house(2.35, '#f4efe0', '#c98a3a'); house(2.95, '#b8d0dc', '#c9503f'); house(4, '#f1dfb8', '#6a8a58'); house(4.55, '#e8b8a0', '#a8503f'); house(5.62, '#f4efe0', '#5f6f9a'); house(6.15, '#d8c0e0', '#c9503f');
    at(1.14, 98, () => { box(c, -8, -12, 16, 24, '#f6f0dc'); box(c, -2.5, -8, 5, 16, '#d8413a'); box(c, -7, -2.5, 14, 5, '#d8413a'); }); at(5.35, 100, () => { box(c, -9, -10, 18, 20, '#6e7078'); c.fillStyle = '#f6f0dc'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText('P', 0, 5); });
    for (let i = 0; i < 60; i++) { const a = r(0, TAU), q = r() < 0.5 ? r(176, 190) : r(84, 114), [x, y] = P(a, q); if (spokes.some(s => Math.abs(s - a) < 0.28) && q < 120) continue; disc(c, x + 3, y + 4, 4.6 * k, 'rgba(30,60,30,0.3)'); disc(c, x, y, 4.4 * k, i % 3 ? '#4d8a52' : '#6ca257'); disc(c, x - 4, y - 5, 2 * k, 'rgba(255,255,255,0.22)'); }
    c.restore();
    for (let i = 0; i < 52000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,0.1)' : 'rgba(20,20,20,0.12)'; const [x, y] = P(r(0, TAU), Math.sqrt(r()) * 208); c.fillRect(x, y, 2.4, 3.4); } // the pile
});

// --- Outside --------------------------------------------------------------------------------------------------------------
export const fields = () => canvasTexture(1024, 768, (c, w, h) => {
    const r = stream(15); shade(c, w, h, [[0, '#7db4e2'], [0.3, '#bcd6e2'], [0.5, '#ffe3b0'], [0.58, '#ffce94'], [0.6, '#cbd08a'], [1, '#8fb45c']]);
    disc(c, 250, 352, 34, 'rgba(255,250,220,0.95)'); disc(c, 250, 352, 80, 'rgba(255,240,190,0.25)'); disc(c, 250, 352, 150, 'rgba(255,240,190,0.16)');
    const hill = (y, a, f, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * f + y) * a); c.lineTo(w, h); c.fill(); };
    hill(430, 16, 0.008, '#a8bfae'); hill(462, 12, 0.012, '#9dbb7c'); hill(498, 14, 0.009, '#d9c26a'); hill(540, 10, 0.013, '#8fb45c'); hill(610, 14, 0.008, '#a8c468');
    c.save(); c.globalAlpha = 0.35; for (let i = 0; i < 26; i++) line(c, [[430 + i * 24, 505], [280 + i * 46, 548]], '#a88a3a', 2); c.restore();
    for (let i = 0; i < 60; i++) { const x = r(0, w), y = r(470, 480) + (i % 3) * 38, s = 8 + (i % 3) * 7; disc(c, x, y, s, i % 2 ? '#6d9a50' : '#7fa858', s * 0.8); }
    const house = (x, y, s, wall, roof) => { box(c, x - 26 * s, y - 24 * s, 52 * s, 24 * s, wall); poly(c, [[x - 32 * s, y - 24 * s], [x, y - 50 * s], [x + 32 * s, y - 24 * s]], roof); box(c, x - 5 * s, y - 16 * s, 10 * s, 16 * s, '#6b4630'); for (const q of [-17, 11]) box(c, x + q * s, y - 18 * s, 7 * s, 7 * s, '#ffe9a0'); };
    house(700, 486, 1, '#f7ead2', '#b8493a'); house(782, 494, 1.3, '#f1ddc0', '#8a5040'); house(560, 480, 0.8, '#f7ead2', '#a86048'); box(c, 632, 420, 16, 64, '#f7f0de'); poly(c, [[628, 420], [640, 372], [652, 420]], '#7a9a8e'); box(c, 648, 454, 44, 30, '#f7f0de'); poly(c, [[644, 454], [656, 438], [692, 438], [698, 454]], '#b8493a'); // a church among the houses
    line(c, [[760, 768], [720, 640], [790, 560], [740, 500]], '#e6d6a8', 14);
});
export const clouds = () => { const t = canvasTexture(1024, 256, (c, w, h) => {
    const r = stream(16);
    for (let i = 0; i < 7; i++) { const x = 90 + i * 140, y = r(70, 170), s = r(0.6, 1.2); for (let q = 0; q < 9; q++) softly(c, 6, q % 2 ? 'rgba(255,246,232,0.75)' : 'rgba(255,226,196,0.6)', () => disc(c, x + (q - 4) * 14 * s, y - Math.sin(q / 8 * 3.14) * 24 * s + r(-6, 6), r(14, 26) * s, '#000')); }
}); t.wrapS = THREE.RepeatWrapping; return t; };
/** A branch of the apple tree outside. */
export const branch = () => canvasTexture(512, 512, (c, w, h) => {
    const r = stream(17); line(c, [[512, 70], [380, 130], [250, 150], [120, 230]], '#7a5438', 13); line(c, [[380, 130], [300, 240], [250, 330]], '#7a5438', 8); line(c, [[250, 150], [170, 110], [90, 110]], '#7a5438', 6);
    const twigs = [[512, 70], [440, 100], [380, 130], [310, 142], [250, 150], [180, 190], [120, 230], [340, 185], [300, 240], [270, 290], [250, 330], [170, 110], [90, 110]];
    for (let i = 0; i < 170; i++) { const [x, y] = twigs[i % 13], a = r(0, TAU), q = r(8, 54); c.save(); c.translate(x + Math.cos(a) * q, y + Math.sin(a) * q); c.rotate(r(0, TAU)); disc(c, 0, 0, 15, ['#7fae4c', '#97c25a', '#5f9440', '#b4cf62'][i % 4], 7); line(c, [[-13, 0], [13, 0]], 'rgba(255,255,210,0.35)', 1.4); c.restore(); }
    for (const [x, y] of [[300, 200], [150, 262], [262, 362], [400, 170]]) { disc(c, x, y, 15, '#e0533c'); disc(c, x - 5, y - 5, 4, 'rgba(255,255,255,0.6)'); }
});
/** The window's light on the floor: four panes with soft edges. */
export const sunPatch = () => canvasTexture(256, 256, (c, w, h) => { box(c, 0, 0, w, h, '#000'); for (const x of [30, 134]) for (const y of [26, 122]) softly(c, 6, '#fff', () => c.fillRect(x, y, 92, y > 100 ? 104 : 84)); });

// --- Pictures ---------------------------------------------------------------------------------------------------------------
const SIZE = 2048, HAND = '"Comic Sans MS", "Chalkboard SE", sans-serif';
/** [x, y, w, h] on the sheet. */
const CELLS = {
    world: [0, 0, 768, 512], board: [768, 0, 768, 512], space: [1536, 0, 512, 512],
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`draw${i}`, [i * 256, 512, 256, 192]])),
    ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`cube${i}`, [i % 8 * 192, 704 + (i >> 3) * 192, 192, 192]])),
    chart: [1536, 704, 128, 512], clock: [1664, 704, 192, 192], label: [1664, 896, 192, 192], sole: [1856, 704, 192, 384],
    wall: [0, 1088, 1024, 192], stripe: [1024, 1088, 512, 128], page: [0, 1280, 512, 320], homework: [512, 1280, 256, 320], puzzle: [768, 1280, 320, 320], mat: [1088, 1280, 384, 256], note: [1472, 1280, 128, 128], name: [1472, 1408, 384, 128],
    plan: [0, 1600, 640, 448], dino: [640, 1600, 384, 448], cover0: [1024, 1600, 192, 256], cover1: [1216, 1600, 192, 256], cover2: [1408, 1600, 192, 256], envelope: [1600, 1600, 224, 160], cork: [1024, 1856, 512, 192], face: [1856, 1088, 192, 192],
};
export const CUBES = 'A B C ★ M K Z ✈ 1 2 3 ☀ E O P ♥'.split(' ');
const INK = ['#d8413a', '#3b78c9', '#4ea45a', '#e09a2a'];
const paper = (c, w, h, color = '#fffaf0') => { box(c, 0, 0, w, h, color); c.strokeStyle = 'rgba(120,100,80,0.25)'; c.lineWidth = 3; c.strokeRect(1, 1, w - 2, h - 2); };
const jet = (c, x, y, s, a, color) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); poly(c, [[0, -50], [8, -20], [48, 16], [48, 26], [9, 16], [7, 36], [20, 48], [-20, 48], [-7, 36], [-9, 16], [-48, 26], [-48, 16], [-8, -20]], color); c.restore(); };
const DRAW = [
    (c, w, h) => { box(c, 0, 0, w, 60, '#bfe0f0'); for (let x = 6; x < w; x += 12) line(c, [[x, h - 6], [x + 5, h - 34]], '#5aa84a', 5); poly(c, [[70, 90], [120, 44], [170, 90]], '#d8413a'); c.strokeStyle = '#7a4a2a'; c.lineWidth = 6; c.strokeRect(80, 92, 80, 66); box(c, 110, 116, 22, 42, '#7a4a2a'); disc(c, 216, 34, 20, '#f6c23a'); for (let i = 0; i < 9; i++) { const a = i * 0.7; line(c, [[216 + Math.cos(a) * 26, 34 + Math.sin(a) * 26], [216 + Math.cos(a) * 38, 34 + Math.sin(a) * 38]], '#f6c23a', 5); } },
    (c) => { jet(c, 140, 90, 1.25, 1.2, '#3b78c9'); line(c, [[20, 160], [60, 130], [90, 112]], '#d8413a', 5); disc(c, 60, 44, 20, '#cfe2ee'); disc(c, 84, 40, 24, '#cfe2ee'); },
    (c) => { disc(c, 128, 124, 46, '#b07b4a', 50); disc(c, 128, 62, 34, '#c08a56'); for (const s of [-1, 1]) { disc(c, 128 + s * 28, 34, 13, '#b07b4a'); disc(c, 128 + s * 12, 56, 4, '#222'); } disc(c, 128, 72, 12, '#f0d8b0', 9); disc(c, 128, 68, 5, '#222', 4); c.fillStyle = '#d8413a'; c.font = `bold 22px ${HAND}`; c.fillText('TEDDY', 14, 180); },
    (c) => { box(c, 0, 0, 256, 192, '#28325c'); c.fillStyle = '#ffe9a0'; for (let i = 0; i < 12; i++) star(c, 20 + i * 53 % 230, 16 + i * 37 % 160, 7); poly(c, [[128, 18], [158, 70], [158, 136], [98, 136], [98, 70]], '#f1ead9'); disc(c, 128, 80, 14, '#6fb2d6'); poly(c, [[98, 104], [74, 146], [98, 136]], '#d8413a'); poly(c, [[158, 104], [182, 146], [158, 136]], '#d8413a'); poly(c, [[108, 138], [128, 184], [148, 138]], '#f6a23a'); },
    (c) => { ['#d8413a', '#f0862e', '#f6c23a', '#4ea45a', '#3b78c9', '#8a5aa6'].forEach((k, i) => { c.strokeStyle = k; c.lineWidth = 11; c.beginPath(); c.arc(128, 172, 130 - i * 12, Math.PI, 0); c.stroke(); }); },
    (c) => { box(c, 0, 116, 256, 76, '#8cc6e4'); poly(c, [[60, 120], [200, 120], [176, 156], [84, 156]], '#a8643a'); line(c, [[128, 120], [128, 26]], '#7a4a2a', 6); poly(c, [[134, 30], [194, 104], [134, 104]], '#f1ead9'); poly(c, [[122, 44], [76, 104], [122, 104]], '#d8413a'); for (let i = 0; i < 5; i++) line(c, [[i * 54, 172], [i * 54 + 18, 162], [i * 54 + 36, 172]], '#3b78c9', 5); },
    (c) => { const m = [['#d8413a', 50, 70], ['#3b78c9', 106, 58], ['#4ea45a', 158, 84], ['#8a5aa6', 206, 104]]; for (const [k, x, y] of m) { disc(c, x, y - 24, 13, '#f0c8a0'); line(c, [[x, y - 10], [x, y + 36]], k, 15); line(c, [[x - 20, y + 6], [x + 20, y + 6]], k, 6); line(c, [[x, y + 36], [x - 9, y + 66]], '#444', 6); line(c, [[x, y + 36], [x + 9, y + 66]], '#444', 6); } },
    (c) => { const r = stream(4); for (const k of [...INK, '#8a5aa6']) { let x = r(40, 210), y = r(40, 150); const p = [[x, y]]; for (let i = 0; i < 16; i++) p.push([x = Math.max(12, Math.min(244, x + r(-70, 70))), y = Math.max(12, Math.min(180, y + r(-60, 60)))]); line(c, p, k, 4); } },
];
const PAINT = {
    world(c, w, h) {
        box(c, 0, 0, w, h, '#f3e6c4'); box(c, 18, 18, w - 36, h - 36, '#8fc3dc'); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { c.strokeRect(18, 18, i * 92, h - 36); if (i < 6) c.strokeRect(18, 18, w - 36, i * 80); }
        const land = (pts, k) => { c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = k; c.lineWidth = 20; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); c.stroke(); };
        land([[70, 100], [190, 70], [250, 110], [200, 180], [170, 230], [130, 200], [90, 160]], '#e8a24a'); land([[190, 270], [250, 290], [240, 360], [210, 430], [190, 350]], '#7fb35c'); land([[270, 60], [310, 56], [300, 100]], '#f4efe6'); land([[360, 130], [420, 100], [440, 150], [390, 180]], '#d8685a'); land([[360, 220], [440, 214], [470, 280], [430, 380], [400, 370], [380, 290]], '#f0c84a'); land([[460, 90], [640, 80], [690, 130], [640, 190], [600, 240], [560, 200], [530, 250], [490, 190]], '#b48ac0'); land([[600, 340], [680, 340], [690, 390], [620, 400]], '#e8a24a');
        c.setLineDash([12, 10]); line(c, [[405, 140], [300, 200], [225, 300]], '#c0392b', 5); line(c, [[405, 140], [520, 280], [640, 360]], '#c0392b', 5); c.setLineDash([]); jet(c, 320, 188, 0.5, -2.2, '#fff'); jet(c, 540, 296, 0.5, 2.3, '#fff'); for (const [x, y, s] of [[300, 430, 1], [80, 330, 0.7]]) { poly(c, [[x - 34 * s, y], [x + 34 * s, y], [x + 22 * s, y + 18 * s], [x - 22 * s, y + 18 * s]], '#8a5030'); poly(c, [[x, y - 50 * s], [x + 28 * s, y - 6], [x, y - 6]], '#fff'); }
        c.fillStyle = '#7a4a2a'; c.font = `bold 34px ${HAND}`; c.textAlign = 'center'; c.fillText('THE WORLD', w / 2, h - 34);
        for (const x of [w / 3, w * 2 / 3]) { box(c, x, 0, 3, h, 'rgba(110,80,50,0.25)'); box(c, x + 3, 0, 6, h, 'rgba(255,255,255,0.2)'); } // where it was folded
    },
    board(c, w, h) {
        const r = stream(6); box(c, 0, 0, w, h, '#4d6a5c'); for (let i = 0; i < 60; i++) line(c, [[r(0, w), r(0, h)], [r(0, w), r(0, h)]], 'rgba(255,255,255,0.025)', r(10, 40));
        const W = 'rgba(255,255,255,0.9)'; c.font = `44px ${HAND}`; c.fillStyle = W; c.fillText('2 + 3 = 5', 44, 80); c.fillText('4 + 4 = 9', 44, 142); line(c, [[210, 146], [252, 104]], '#ff9a8a', 6); c.fillStyle = '#ff9a8a'; c.fillText('8', 262, 112);
        line(c, [[60, 420], [160, 300], [260, 420], [60, 420]], '#ffd98a', 6); c.strokeStyle = '#ffd98a'; c.strokeRect(82, 420, 156, 60); disc(c, 330, 250, 30, 'rgba(255,217,138,0.7)');
        c.strokeStyle = W; c.lineWidth = 6; c.beginPath(); c.ellipse(560, 300, 130, 46, -0.2, 0, TAU); c.stroke(); line(c, [[530, 290], [470, 400], [520, 396], [610, 288]], W, 6); line(c, [[545, 262], [530, 190], [566, 194], [610, 250]], W, 6); line(c, [[440, 322], [390, 270], [424, 262], [462, 290]], W, 6); line(c, [[700, 210], [708, 330]], '#9ad0ff', 9); disc(c, 640, 268, 17, 'rgba(154,208,255,0.8)');
        c.font = `36px ${HAND}`; c.fillStyle = '#ffb8c8'; c.fillText('ace pilot!', 520, 112); c.fillStyle = '#ffe9a0'; for (let i = 0; i < 5; i++) star(c, 400 + i * 70, 460 + i % 2 * 14, 13);
    },
    space(c, w, h) {
        const r = stream(7); shade(c, w, h, [[0, '#28306a'], [0.6, '#4a3f86'], [1, '#7a4f8a']]); speckle(c, w, h, r, 170, ['#fff', '#ffe9a0', '#bfe0ff'], 0.8, 2.6);
        disc(c, 0, h, 120, '#ffd25a'); disc(c, 0, h, 150, 'rgba(255,180,70,0.35)'); [[150, 400, 15, '#c8a88a'], [205, 330, 21, '#f0b07a'], [262, 262, 24, '#6fb2e8'], [318, 200, 18, '#e0644a'], [390, 124, 46, '#e8c08a']].forEach(([x, y, q, k]) => { disc(c, x, y, q, k); disc(c, x + q * 0.25, y + q * 0.2, q * 0.8, 'rgba(0,0,0,0.12)'); }); disc(c, 258, 256, 8, '#8fd08a');
        c.save(); c.translate(390, 124); c.rotate(-0.4); c.strokeStyle = '#f6e2b4'; c.lineWidth = 9; c.beginPath(); c.ellipse(0, 0, 80, 20, 0, 0.4, Math.PI - 0.4); c.stroke(); c.restore(); jet(c, 120, 170, 0.9, 0.7, '#f4f0e6'); line(c, [[90, 206], [56, 246]], '#ffb04a', 9);
        c.fillStyle = '#fff'; c.font = `bold 40px ${HAND}`; c.fillText('SPACE', 330, 470);
    },
    ...Object.fromEntries(DRAW.map((paint, i) => [`draw${i}`, (c, w, h) => { paper(c, w, h); c.save(); c.beginPath(); c.rect(5, 5, w - 10, h - 10); c.clip(); paint(c, w, h); c.restore(); }])),
    ...Object.fromEntries(CUBES.map((s, i) => [`cube${i}`, (c, w, h) => { const k = INK[i % 4]; box(c, 0, 0, w, h, '#f3dfb6'); for (let g = 0; g < 14; g++) line(c, [[g * 15, 0], [g * 15 + 6, h]], 'rgba(150,100,50,0.13)', 2.4); c.strokeStyle = k; c.lineWidth = 13; c.strokeRect(15, 15, w - 30, h - 30); c.lineWidth = 3; c.strokeRect(29, 29, w - 58, h - 58); c.fillStyle = k; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 118px Georgia, serif'; if (s === '★') star(c, w / 2, h / 2, 54); else if (s === '✈') jet(c, w / 2, h / 2, 1.05, 0.6, k); else if (s === '☀') { disc(c, w / 2, h / 2, 26, k); for (let a = 0; a < 8; a++) line(c, [[w / 2 + Math.cos(a * TAU / 8) * 36, h / 2 + Math.sin(a * TAU / 8) * 36], [w / 2 + Math.cos(a * TAU / 8) * 52, h / 2 + Math.sin(a * TAU / 8) * 52]], k, 8); } else if (s === '♥') { disc(c, 74, 80, 27, k); disc(c, 118, 80, 27, k); poly(c, [[50, 92], [142, 92], [96, 148]], k); } else c.fillText(s, w / 2, h / 2 + 8); }])),
    chart(c, w, h) { shade(c, w, h, [[0, '#bfe0ea'], [1, '#d8e8b0']]); disc(c, 46, h - 50, 30, '#f0c84a', 40); box(c, 40, 90, 18, h - 160, '#f0c84a'); disc(c, 56, 78, 24, '#f0c84a', 17); disc(c, 62, 72, 3.4, '#222'); for (const [x, y] of [[44, 140], [50, 200], [43, 270], [50, 330], [38, h - 60]]) disc(c, x, y, 6, '#c98a3a', 8); c.fillStyle = '#5a4030'; c.font = 'bold 15px sans-serif'; for (let i = 0; i <= 24; i++) { const y = h - 14 - i * 20; box(c, w - (i % 5 ? 14 : 26), y, 26, 2, '#5a4030'); if (i % 5 === 0) c.fillText(60 + i * 3, w - 56, y + 6); } for (const [y, k] of [[300, '#d8413a'], [250, '#3b78c9'], [212, '#4ea45a']]) line(c, [[74, y], [w - 6, y]], k, 4); },
    clock(c, w, h) { box(c, 0, 0, w, h, '#7a4c2c'); disc(c, 96, 96, 88, '#f6ecd2'); c.fillStyle = '#4a2c1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 24px Georgia, serif'; for (let i = 1; i <= 12; i++) c.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][i - 1], 96 + Math.sin(i / 12 * TAU) * 68, 96 - Math.cos(i / 12 * TAU) * 68); },
    label(c, w, h) { box(c, 0, 0, w, h, '#fff8ea'); c.fillStyle = '#c94a34'; c.font = 'bold 40px sans-serif'; c.fillText('HOPS', 20, 52); c.fillStyle = '#333'; c.font = '20px sans-serif'; c.fillText('size 29', 22, 84); for (let i = 0; i < 26; i++) box(c, 20 + i * 6, 104, i % 3 + 1.5, 60, '#222'); },
    sole(c, w, h) { box(c, 0, 0, w, h, '#f6efe0'); },
    wall(c, w, h) { box(c, 0, 0, w, h, '#f0c860'); for (let j = 0; j < 6; j++) for (let i = -1; i < 17; i++) { c.fillStyle = ['#e8b84a', '#f4d27a', '#ecc258'][(i * 3 + j) % 3] ?? '#e8b84a'; c.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); } for (const x of [130, 512, 894]) { c.fillStyle = '#5a3a2a'; c.beginPath(); c.arc(x, 88, 26, Math.PI, 0); c.lineTo(x + 26, 146); c.lineTo(x - 26, 146); c.fill(); c.strokeStyle = '#d8413a'; c.lineWidth = 8; c.stroke(); } for (const x of [320, 704]) { poly(c, [[x - 36, 40], [x + 36, 40], [x + 36, 110], [x, 150], [x - 36, 110]], '#d8413a'); c.fillStyle = '#fff4d8'; star(c, x, 86, 24); } },
    stripe(c, w, h) { box(c, 0, 0, w, h, '#d9704e'); box(c, 0, 84, w, 12, '#fff2dc'); box(c, 0, 102, w, 6, '#fff2dc'); c.fillStyle = '#fff2dc'; c.font = 'italic bold 72px sans-serif'; c.fillText('HOPS', 28, 68); star(c, 270, 44, 26); c.font = '22px sans-serif'; c.fillText('shoes for running', 312, 44); c.fillText('and jumping', 312, 68); },
    page(c, w, h) { box(c, 0, 0, w, h, '#fffaf0'); box(c, 14, 14, w / 2 - 28, h - 28, '#a8d4e8'); disc(c, 128, 330, 170, '#8cba66', 110); poly(c, [[90, 240], [90, 150], [128, 100], [166, 150], [166, 240]], '#e8d8c0'); poly(c, [[80, 156], [128, 92], [176, 156]], '#c9503f'); jet(c, 190, 76, 0.45, 1, '#d8413a'); disc(c, 60, 66, 20, '#fff'); disc(c, 82, 62, 24, '#fff'); for (let i = 0; i < 9; i++) box(c, w / 2 + 24, 60 + i * 24, i % 4 === 3 ? 120 : 200, 6, 'rgba(60,50,50,0.7)'); c.fillStyle = '#c9503f'; c.font = 'bold 48px Georgia, serif'; c.fillText('O', w / 2 + 22, 48); box(c, w / 2 - 8, 0, 16, h, 'rgba(90,70,50,0.25)'); },
    homework(c, w, h) { paper(c, w, h, '#fdfdf6'); for (let y = 40; y < h; y += 22) box(c, 0, y, w, 1.6, '#a8c8e8'); box(c, 40, 0, 2, h, '#e8a0a0'); c.fillStyle = '#2f4f9a'; c.font = `22px ${HAND}`; ['Ala ma kota,', 'a kot ma', 'samolot.', '', 'Aaa Aaa Aaa', 'Bb Bb Bb Bb'].forEach((t, i) => c.fillText(t, 52, 56 + i * 44 * 0.98)); c.fillStyle = '#d8413a'; star(c, 212, 282, 20); },
    puzzle(c, w, h) { shade(c, w, h, [[0, '#8fc8ec'], [0.6, '#ffe3b0'], [1, '#7fb35c']]); disc(c, 84, 90, 30, '#fff6c8'); jet(c, 200, 130, 1.4, 0.9, '#d8413a'); disc(c, 160, 320, 150, '#6a9a4c', 60); c.strokeStyle = 'rgba(50,40,40,0.55)'; c.lineWidth = 2.6; for (let i = 0; i <= 8; i++) for (let j = 0; j < 8; j++) { const x = i * 40, y = j * 40; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 14); c.arc(x + ((i + j) % 2 ? 5 : -5), y + 20, 7, -2, 2); c.lineTo(x, y + 40); c.stroke(); c.beginPath(); c.moveTo(y, x); c.lineTo(y + 14, x); c.arc(y + 20, x + ((i + j) % 2 ? 5 : -5), 7, 3.4, 6); c.lineTo(y + 40, x); c.stroke(); } },
    mat(c, w, h) { box(c, 0, 0, w, h, '#4f9a86'); for (let i = 0; i <= 24; i++) box(c, i * 16, 0, i % 4 ? 0.8 : 2, h, 'rgba(255,255,220,0.45)'); for (let i = 0; i <= 16; i++) box(c, 0, i * 16, w, i % 4 ? 0.8 : 2, 'rgba(255,255,220,0.45)'); for (let i = 0; i < 14; i++) line(c, [[30 + i * 23, 40 + i * 47 % 170], [70 + i * 23, 60 + i * 31 % 170]], 'rgba(20,60,50,0.4)', 1.6); },
    note(c, w, h) { box(c, 0, 0, w, h, '#ffe680'); c.fillStyle = '#444'; c.font = `22px ${HAND}`; c.fillText('swimming', 12, 46); c.fillText('Tue 16:00', 12, 82); },
    name(c, w, h) { box(c, 0, 0, w, h, '#f6e2b4'); c.strokeStyle = '#3b78c9'; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#d8413a'; c.font = `bold 46px ${HAND}`; c.textAlign = 'center'; c.fillText('PILOTS ONLY', w / 2, 80); },
    plan(c, w, h) { box(c, 0, 0, w, h, '#4a7fb8'); for (let x = 0; x < w; x += 20) box(c, x, 0, x % 100 ? 0.8 : 2, h, 'rgba(255,255,255,0.2)'); for (let y = 0; y < h; y += 20) box(c, 0, y, w, y % 100 ? 0.8 : 2, 'rgba(255,255,255,0.2)'); const W = '#f4f8ff'; c.lineWidth = 4; const out = pts => line(c, [...pts, pts[0]], W, 4); out([[210, 40], [226, 100], [340, 176], [340, 200], [228, 180], [222, 260], [256, 290], [256, 304], [164, 304], [164, 290], [198, 260], [192, 180], [80, 200], [80, 176], [194, 100]]); out([[390, 260], [430, 238], [560, 232], [596, 196], [610, 196], [600, 262], [440, 276]]); c.strokeStyle = W; c.beginPath(); c.arc(480, 110, 52, 0, TAU); c.stroke(); for (let i = 0; i < 6; i++) line(c, [[480, 110], [480 + Math.cos(i * TAU / 6) * 52, 110 + Math.sin(i * TAU / 6) * 52]], W, 3); line(c, [[80, 336], [340, 336]], W, 2); c.fillStyle = W; c.font = '24px monospace'; c.fillText('26.4 cm', 160, 366); c.font = 'bold 34px monospace'; c.fillText('BIPLANE No. 7', 340, 410); },
    dino(c, w, h) { shade(c, w, h, [[0, '#f6d08a'], [1, '#e89a6a']]); disc(c, 290, 100, 50, '#fff0c0'); poly(c, [[0, 330], [90, 210], [170, 330]], '#b8604a'); poly(c, [[66, 242], [90, 210], [112, 240], [92, 254]], '#ffd25a'); box(c, 0, 330, w, 118, '#7fa85a'); const g = '#4c8a5e'; disc(c, 220, 280, 82, g, 54); line(c, [[160, 260], [120, 180], [130, 120]], g, 36); disc(c, 118, 112, 30, g, 20); line(c, [[290, 280], [350, 310], [376, 350]], g, 26); for (const x of [175, 210, 245, 275]) line(c, [[x, 310], [x, 366]], g, 24); disc(c, 108, 106, 4, '#fff'); for (let i = 0; i < 6; i++) disc(c, 180 + i * 18, 256 + i % 2 * 20, 8, '#6aa878'); c.fillStyle = '#5a3426'; c.font = `bold 44px ${HAND}`; c.textAlign = 'center'; c.fillText('DINOSAURS', w / 2, 426); },
    cover0(c, w, h) { box(c, 0, 0, w, h, '#3b78c9'); jet(c, 96, 150, 1.4, 0.4, '#fff'); c.fillStyle = '#ffe680'; c.font = `bold 32px ${HAND}`; c.fillText('PLANES', 28, 48); },
    cover1(c, w, h) { box(c, 0, 0, w, h, '#4ea45a'); disc(c, 96, 150, 54, '#f0c84a'); disc(c, 78, 138, 6, '#222'); disc(c, 114, 138, 6, '#222'); poly(c, [[84, 154], [108, 154], [96, 174]], '#f0862e'); c.fillStyle = '#fff'; c.font = `bold 32px ${HAND}`; c.fillText('DUCK', 48, 48); },
    cover2(c, w, h) { box(c, 0, 0, w, h, '#c9503f'); poly(c, [[40, 220], [40, 120], [60, 120], [60, 140], [86, 140], [86, 96], [106, 96], [106, 140], [132, 140], [132, 120], [152, 120], [152, 220]], '#f6e2b4'); c.fillStyle = '#f6e2b4'; c.font = `bold 30px ${HAND}`; c.fillText('CASTLES', 22, 52); },
    envelope(c, w, h) { paper(c, w, h, '#f6e8d0'); line(c, [[0, 0], [112, 90], [224, 0]], 'rgba(120,90,60,0.5)', 3); box(c, 176, 16, 34, 40, '#d8413a'); },
    cork(c, w, h) { const r = stream(9); box(c, 0, 0, w, h, '#d9a86c'); speckle(c, w, h, r, 3000, ['rgba(120,76,36,0.4)', 'rgba(255,226,176,0.4)', 'rgba(90,54,26,0.35)'], 0.8, 2.6); },
    face(c, w, h) { box(c, 0, 0, w, h, '#fffaf0'); },
};
export function decals(list, { lift = 0 } = {}) {
    const map = canvasTexture(SIZE, SIZE, c => { for (const [name, paint] of Object.entries(PAINT)) { const [x, y, w, h] = CELLS[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); paint(c, w, h); c.restore(); } });
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), e = new THREE.Euler(), n = new THREE.Vector3();
    for (const { name, at, w, h, rx = 0, ry = 0, rz = 0 } of list) {
        const [sx, sy, sw, sh] = CELLS[name]; e.set(rx, ry, rz, 'YXZ'); n.set(0, 0, 1).applyEuler(e);
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * w, (b - 0.5) * h, lift).applyEuler(e); pos.push(at[0] + v.x, F + at[1] + v.y, at[2] + v.z); nor.push(n.x, n.y, n.z); uv.push((sx + 2 + a * (sw - 4)) / SIZE, 1 - (sy + 2 + (1 - b) * (sh - 4)) / SIZE); }
    }
    const geo = new THREE.BufferGeometry();
    for (const [k, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.receiveShadow = true;
    return m;
}
