/**
 * Everything painted in the gamer's bedroom (gamerLook.js, gamerThings.js).
 *
 *   floorboards(), wallpaper(), ceilingSky(), carpet(), city(), reflections()   a texture each
 *   decals(list)     one mesh of flat pictures out of one sheet: { name, at: [x, y from the floor, z], w, h, rx, ry, rz }, facing +z before they
 *                    are turned. The names are CELLS below
 *   arcade()         → { map, draw(t) }: the game on the monitor, playing by itself; draw() paints the moment t (seconds)
 *
 * Phones get smaller canvases (SHARP): every painter draws in the full size's units and the canvas is scaled under it.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { jet, pixels } from '../../world/bedroom/look.js';
import { canvasTexture, speckle, star, stream } from '../../world/roomKit.js';

const TAU = Math.PI * 2, F = groundLevel;
const PINK = '#ff3d9a', CYAN = '#2fe0ff', VIOLET = '#8a5cff', LIME = '#9dff5a', AMBER = '#ffb648';
/** Pixels painted per pixel of the full size, by the level of graphics: a texture's memory goes with the square of it. */
const SHARP = { high: 1, medium: 0.7, low: 0.6 };
function painted(w, h, paint, repeat) {
    const k = SHARP[quality().name] ?? 1;
    return canvasTexture(Math.round(w * k), Math.round(h * k), (c, a, b) => { c.scale(a / w, b / h); paint(c, w, h); }, repeat);
}

const line = (c, pts, color, w = 4) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const disc = (c, x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const shade = (c, w, h, stops, turn = false) => { const g = c.createLinearGradient(0, 0, turn ? w : 0, turn ? 0 : h); for (const [at, color] of stops) g.addColorStop(at, color); c.fillStyle = g; c.fillRect(0, 0, w, h); };
const words = (c, s, x, y, size, color, font = 'sans-serif', align = 'center') => { c.fillStyle = color; c.textAlign = align; c.font = `bold ${size}px ${font}`; c.fillText(s, x, y); };

// --- The shell --------------------------------------------------------------------------------------------------------------
/** Oiled oak in the evening, a tile of 825 × 825 units. The boards run on over its edge. */
export const floorboards = () => painted(1024, 1024, (c, w, h) => {
    const r = stream(81), N = 9, bw = w / N;
    for (let i = 0; i < N; i++) {
        const cut = [r(60, 460), r(540, 980)], x = i * bw;
        for (const [y0, y1] of [[cut[0], cut[1]], [cut[1], cut[0] + h]]) {
            const tone = `hsl(${r(18, 26)}, ${r(15, 22)}%, ${r(48, 57)}%)`, marks = Array.from({ length: 13 }, () => [r(3, bw - 3), r(-7, 7), r(0.8, 2.6), r(0.06, 0.2), r()]), knot = r() < 0.5 ? [r(24, bw - 24), r(60, y1 - y0 - 60)] : null;
            for (const up of [0, -h]) { // the board that crosses the edge is drawn at both ends
                const y = y0 + up, l = y1 - y0; if (y > h || y + l < 0) continue;
                c.save(); c.beginPath(); c.rect(x, y, bw, l); c.clip(); box(c, x, y, bw, l, tone);
                for (const [gx, a, lw, k, warm] of marks) { c.strokeStyle = warm > 0.4 ? `rgba(48,20,14,${k})` : `rgba(255,214,176,${k})`; c.lineWidth = lw; c.beginPath(); c.moveTo(x + gx, y); c.bezierCurveTo(x + gx + a, y + l / 3, x + gx - a, y + l * 2 / 3, x + gx + a / 2, y + l); c.stroke(); }
                if (knot) for (let q = 6; q > 0; q--) { c.strokeStyle = `rgba(50,22,14,${0.5 - q * 0.06})`; c.lineWidth = 2; c.beginPath(); c.ellipse(x + knot[0], y + knot[1], q * 2.2, q * 5, 0, 0, TAU); c.stroke(); }
                box(c, x, y, bw, 2.4, 'rgba(24,10,10,0.8)'); box(c, x, y + 2.4, bw, 1.4, 'rgba(255,220,190,0.2)');
                c.restore();
            }
        }
    }
    for (let i = 0; i < N; i++) { box(c, i * bw - 1.3, 0, 2.6, h, 'rgba(24,10,10,0.78)'); box(c, i * bw + 1.3, 0, 1.4, h, 'rgba(255,220,190,0.2)'); }
    for (let i = 0; i < 40; i++) { const x = r(0, w), y = r(0, h), a = r(0, TAU), l = r(8, 50); line(c, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], `rgba(255,226,206,${r(0.05, 0.16)})`, 1.2); }
}, [1, 1]);

/** Plaster in violet with little signs from old games in nearly the same colour: a tile of 300 × 300 units. */
export const wallpaper = () => painted(512, 512, (c, w, h) => {
    const r = stream(82); box(c, 0, 0, w, h, '#938bd2');
    for (let i = 0; i < 2600; i++) box(c, r(0, w), r(0, h), r(1, 4), r(1, 4), i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(20,10,60,0.05)');
    const ink = 'rgba(190,184,246,0.75)', signs = [
        (x, y) => pixels(c, x - 22, y - 16, 4, ink), (x, y) => jet(c, x, y, 0.5, ink),
        (x, y) => { c.strokeStyle = ink; c.lineWidth = 5; c.strokeRect(x - 25, y - 14, 50, 28); box(c, x - 18, y - 2.5, 14, 5, ink); box(c, x - 13.5, y - 7, 5, 14, ink); disc(c, x + 8, y + 3, 4, ink); disc(c, x + 17, y - 3, 4, ink); },
        (x, y) => { for (const [a, b, n] of [[-3, -3, 2], [1, -3, 2], [-4, -2, 8], [-4, -1, 8], [-3, 0, 6], [-2, 1, 4], [-1, 2, 2]]) box(c, x + a * 5, y + b * 5, n * 5, 5, ink); },
        (x, y) => { box(c, x - 19, y - 22, 38, 40, ink); box(c, x - 13, y - 15, 26, 17, '#938bd2'); box(c, x - 13, y + 18, 26, 6, ink); for (const q of [-8, 0, 8]) box(c, x + q - 1.5, y + 8, 3, 10, '#938bd2'); }]; // a cartridge
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) signs[(i * 2 + j * 3) % 5]((i + (j % 2 ? 0.72 : 0.26)) * w / 4, (j + 0.5) * h / 4);
}, [1, 1]);

/** The ceiling: stars that glow in the dark, stuck on by hand, joined into figures here and there. A tile of 825 × 825. */
export const ceilingSky = () => painted(640, 640, (c, w, h) => {
    const r = stream(83); box(c, 0, 0, w, h, '#5b5596');
    for (let i = 0; i < 70; i++) { const x = r(0, w), y = r(0, h), q = r(30, 90); const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, i % 3 ? 'rgba(120,104,190,0.16)' : 'rgba(40,36,90,0.18)'); g.addColorStop(1, 'rgba(90,84,150,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
    c.fillStyle = '#cfffc0'; for (let i = 0; i < 46; i++) star(c, r(14, w - 14), r(14, h - 14), r(2.5, 7));
    for (const f of [[[90, 120], [150, 90], [210, 130], [270, 110], [330, 160], [320, 220], [250, 210], [210, 130]], [[430, 420], [480, 470], [540, 450], [580, 510], [520, 560], [480, 470]]]) { line(c, f, 'rgba(207,255,192,0.28)', 1.6); c.fillStyle = '#e4ffd8'; for (const [x, y] of f) star(c, x, y, 9); }
    disc(c, 520, 150, 40, '#d6ffc4'); disc(c, 506, 142, 36, '#5b5596');
}, [1, 1]);

/** The carpet of an amusement arcade, 560 × 620 units: everything on it would glow under black light. */
export const carpet = () => painted(920, 1020, (c, w, h) => {
    const r = stream(84), ink = [PINK, CYAN, LIME, AMBER, VIOLET]; box(c, 0, 0, w, h, '#2c2654');
    for (let i = 0; i < 26; i++) { const x = r(0, w), y = r(0, h), q = r(60, 170), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, i % 2 ? 'rgba(98,60,170,0.42)' : 'rgba(30,80,150,0.36)'); g.addColorStop(1, 'rgba(44,38,84,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
    speckle(c, w, h, r, 420, ['#ffffff', '#c9b8ff', '#9fe8ff'], 0.7, 2.2);
    const things = [
        (s, k) => { c.lineWidth = 7; c.strokeStyle = k; c.beginPath(); for (let i = 0; i <= 14; i++) c.lineTo(-48 + i * 7, Math.sin(i * 1.25) * 13); c.stroke(); },
        (s, k) => { disc(c, 0, 0, s, k); disc(c, s * 0.3, s * 0.25, s * 0.78, 'rgba(20,10,60,0.3)'); c.save(); c.rotate(-0.4); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, s * 1.75, s * 0.45, 0, 0.35, Math.PI - 0.35); c.stroke(); c.restore(); },
        (s, k) => { c.lineWidth = 6; c.strokeStyle = k; c.beginPath(); c.moveTo(0, -s); c.lineTo(s, s * 0.75); c.lineTo(-s, s * 0.75); c.closePath(); c.stroke(); },
        (s, k) => { c.fillStyle = k; star(c, 0, 0, s * 1.15); },
        (s, k) => { c.lineWidth = 6; c.strokeStyle = k; c.beginPath(); c.arc(0, 0, s * 0.8, 0, TAU); c.stroke(); disc(c, 0, 0, s * 0.3, k); },
        (s, k) => jet(c, 0, 0, s / 30, k),
        (s, k) => pixels(c, -s, -s * 0.75, s / 5.5, k),
        (s, k) => { poly(c, [[-5, -s * 1.2], [s * 0.6, -s * 1.2], [3, -4], [s * 0.7, -4], [-s * 0.5, s * 1.3], [-3, 5], [-s * 0.7, 5]], k); },
    ];
    // One thing to a cell of a loose grid: nothing lies on anything else
    const nx = 8, ny = 9; let n = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) { c.save(); c.translate(64 + (i + 0.5 + r(-0.2, 0.2)) * (w - 128) / nx, 64 + (j + 0.5 + r(-0.2, 0.2)) * (h - 128) / ny); c.rotate(r(0, TAU)); c.globalAlpha = 0.72; things[(n * 3 + j) % 8](r(19, 27), ink[(n + j * 2) % 5]); c.restore(); }
    for (let i = 0; i < 90; i++) disc(c, r(50, w - 50), r(50, h - 50), r(2, 5), ink[i % 5]);
    c.lineJoin = 'miter'; for (const [q, lw, k] of [[12, 24, '#1a1638'], [32, 10, VIOLET], [46, 4, CYAN], [56, 3, PINK]]) { c.strokeStyle = k; c.lineWidth = lw; c.strokeRect(q, q, w - 2 * q, h - 2 * q); }
    for (let i = 0; i < 26000; i++) box(c, r(0, w), r(0, h), 1.6, 3, i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,20,0.14)'); // the pile
});

/** The far side of the town at night. The near houses are models (gamerLook.js outside). */
export const city = () => painted(768, 448, (c, w, h) => {
    const r = stream(85); shade(c, w, h, [[0, '#0a1036'], [0.45, '#2c2766'], [0.74, '#8a4684'], [0.9, '#e07c78'], [1, '#f0a070']]);
    for (let i = 0; i < 130; i++) disc(c, r(0, w), r(0, h * 0.55), r(0.6, 1.7), `rgba(255,255,255,${r(0.3, 0.95)})`);
    const g = c.createRadialGradient(590, 92, 20, 590, 92, 130); g.addColorStop(0, 'rgba(253,243,207,0.4)'); g.addColorStop(1, 'rgba(253,243,207,0)'); c.fillStyle = g; c.fillRect(450, 0, 318, 230);
    disc(c, 590, 92, 36, '#fdf3cf'); for (const [x, y, q] of [[580, 82, 7], [604, 104, 9], [596, 76, 4], [576, 108, 5]]) disc(c, x, y, q, 'rgba(206,190,150,0.55)');
    for (const [x, y, s] of [[180, 150, 1.3], [430, 210, 1], [690, 190, 0.8]]) for (let q = 0; q < 7; q++) disc(c, x + (q - 3) * 26 * s, y + Math.abs(q - 3) * 2, 30 * s, 'rgba(150,96,160,0.16)', 9 * s);
    for (const [base, tone, lo, hi, lit] of [[0.62, '#4a3a78', 50, 130, 0.16], [0.8, '#2b2456', 60, 180, 0.34]]) for (let x = -8; x < w;) {
        const bw = r(24, 50), bh = r(lo, hi); box(c, x, h * base - bh + 60, bw, h, tone); if (r() < 0.25) box(c, x + bw / 2 - 1, h * base - bh + 36, 2, 24, tone);
        for (let wy = h * base - bh + 68; wy < h; wy += 9) for (let wx = x + 4; wx < x + bw - 5; wx += 7) if (r() < lit) box(c, wx, wy, 3.4, 4.6, r() < 0.8 ? '#ffd27a' : '#8fd8ff');
        x += bw + r(-2, 5);
    }
});

/** What the room's plastic and varnish mirror: the strips of light under a dark ceiling, all round (a latitude-longitude picture). */
export function reflections() {
    const t = canvasTexture(256, 128, (c, w, h) => {
        shade(c, w, h, [[0, '#16142c'], [0.3, '#2a2650'], [0.5, '#1c1836'], [1, '#0c0a16']]);
        for (let x = 0; x < w; x += 4) { const k = 0.5 - 0.5 * Math.cos(x / w * TAU); const g = c.createLinearGradient(0, 24, 0, 46); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgb(${Math.round(47 + 208 * k)},${Math.round(224 - 163 * k)},${Math.round(255 - 101 * k)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x, 24, 4, 22); }
        disc(c, 128, 5, 60, 'rgba(255,220,170,0.75)', 6);
    });
    t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
}

// --- Pictures ---------------------------------------------------------------------------------------------------------------
const W = 1536, H = 1024;
/** [x, y, w, h] on the sheet. */
const CELLS = {
    sun: [0, 0, 300, 420], invader: [300, 0, 300, 420], pilot: [600, 0, 300, 420], ace: [900, 0, 300, 420], film: [1200, 0, 300, 420],
    level: [0, 420, 720, 200], pizza: [720, 420, 200, 200], sign: [920, 420, 200, 200], calendar: [1120, 420, 160, 200], amp: [1280, 420, 160, 50], tag: [1280, 470, 160, 60], note: [1280, 530, 80, 80], ticket: [1360, 530, 140, 80],
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`case${i}`, [i * 150, 620, 150, 200]])),
    ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`spine${i}`, [900 + i * 30, 620, 30, 200]])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [`photo${i}`, [1260 + i % 2 * 130, 620 + (i >> 1) * 100, 130, 100]])),
    mat: [0, 820, 560, 200], deck: [560, 820, 420, 110], label0: [560, 930, 90, 90], label1: [650, 930, 90, 90], label2: [740, 930, 90, 90], label3: [830, 930, 90, 90], page: [980, 820, 260, 200], chips: [1240, 820, 150, 200], cork: [1390, 820, 146, 200],
};
const TITLES = [['STAR', 'BAKER', '#e0533c', '#ffd27a'], ['MOON', 'TAXI', '#2f6fd8', '#c9e8ff'], ['CAVE', 'KART', '#3a9a5a', '#e8ffb0'], ['NIGHT', 'FERRY', '#4a3a9a', '#ffb0dc'], ['TURNIP', 'QUEST', '#d8862a', '#fff0b8'], ['ROBO', 'CHESS', '#2aa0a8', '#eafff8']];
const SPINES = [...TITLES.map(([a, b, k, i]) => [`${a} ${b}`, k, i]), ['HOW TO FLY', '#f0e6d0', '#8a3a2a'], ['ATLAS OF JETS', '#1e3a5a', '#f0d890'], ['PIXEL ART', '#ff7ab0', '#3a1440'], ['ROBOTS A–Z', '#4a5060', '#9dff5a'], ['MATHS 7', '#e8c84a', '#30407a'], ['SPACE', '#1a1640', '#8fd8ff']];
function dusk(c, w, h) { shade(c, w, h, [[0, '#1a0b3f'], [0.4, '#7a2a80'], [0.62, '#ff6a8a'], [0.63, '#12082c'], [1, '#2a0f55']]); }
const PAINT = {
    sun(c, w, h) { // synthwave
        const r = stream(3), y0 = h * 0.63; dusk(c, w, h); speckle(c, w, h * 0.35, r, 60, ['#fff', '#ffd0f0'], 0.6, 1.7);
        const s = c.createLinearGradient(0, 90, 0, y0); s.addColorStop(0, '#fff07a'); s.addColorStop(1, '#ff4f8b'); c.fillStyle = s; c.beginPath(); c.arc(w / 2, 182, 88, 0, TAU); c.fill();
        for (let i = 0; i < 6; i++) box(c, 50, 178 + i * 15, 200, 2.5 + i * 1.5, '#a8387f');
        for (const [pts, k] of [[[[0, 262], [40, 214], [70, 240], [118, 196], [160, 262]], '#2a1152'], [[[150, 262], [196, 206], [226, 236], [262, 200], [300, 250], [300, 264]], '#361662']]) poly(c, pts, k);
        box(c, 0, y0, w, h, '#12082c'); for (let i = -10; i <= 10; i++) line(c, [[w / 2 + i * 13, y0], [w / 2 + i * 74, h]], CYAN, 1.8); for (let i = 0; i < 8; i++) line(c, [[0, y0 + i * i * 3.3], [w, y0 + i * i * 3.3]], CYAN, 1.8);
        poly(c, [[118, 372], [128, 340], [172, 340], [182, 372]], '#1a1030'); box(c, 108, 356, 84, 30, '#ff3d9a'); box(c, 114, 362, 16, 8, '#ffe45e'); box(c, 170, 362, 16, 8, '#ffe45e'); box(c, 112, 384, 18, 10, '#0c0618'); box(c, 170, 384, 18, 10, '#0c0618');
        words(c, 'NIGHT DRIVE', w / 2, 46, 32, '#ffe9ff'); words(c, 'NIGHT DRIVE', w / 2 + 2, 44, 32, CYAN);
    },
    invader(c, w, h) {
        shade(c, w, h, [[0, '#0c0d1c'], [1, '#1c1440']]); for (let y = 0; y < h; y += 4) box(c, 0, y, w, 1.4, 'rgba(255,255,255,0.03)');
        c.globalAlpha = 0.3; pixels(c, 44, 82, 20, LIME); c.globalAlpha = 1; pixels(c, 51, 88, 18, LIME); for (let i = 0; i < 5; i++) pixels(c, 26 + i * 52, 40, 3, [PINK, CYAN, AMBER, VIOLET, PINK][i]);
        words(c, 'INSERT', w / 2, 312, 46, '#fff', 'monospace'); words(c, 'COIN', w / 2, 362, 52, PINK, 'monospace'); disc(c, 60, 346, 17, AMBER); disc(c, 60, 346, 11, '#d8862a'); disc(c, 240, 346, 17, AMBER); disc(c, 240, 346, 11, '#d8862a'); words(c, '© 19XX', w / 2, 400, 16, '#8a86b8', 'monospace');
    },
    pilot(c, w, h) { // a helmet
        box(c, 0, 0, w, h, '#f0862e'); for (let i = 0; i < 16; i += 2) { c.fillStyle = '#f8c662'; c.beginPath(); c.moveTo(w / 2, 200); c.arc(w / 2, 200, 460, i / 16 * TAU, (i + 1) / 16 * TAU); c.fill(); }
        disc(c, w / 2 + 6, 196, 106, 'rgba(90,30,10,0.35)'); disc(c, w / 2, 190, 104, '#f4f1ea'); c.save(); c.beginPath(); c.arc(w / 2, 190, 104, 0, TAU); c.clip(); box(c, w / 2 - 17, 80, 34, 100, '#d8352f'); box(c, w / 2 - 26, 80, 5, 100, '#1b2440'); box(c, w / 2 + 21, 80, 5, 100, '#1b2440'); disc(c, 220, 260, 110, 'rgba(90,70,110,0.2)'); c.restore();
        disc(c, w / 2, 204, 84, '#1b2440', 50); const g = c.createLinearGradient(70, 160, 230, 250); g.addColorStop(0, '#8ff0ff'); g.addColorStop(0.5, '#3a6ad8'); g.addColorStop(1, '#ff7ab8'); c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, 204, 76, 43, 0, 0, TAU); c.fill(); disc(c, 116, 186, 22, 'rgba(255,255,255,0.75)', 8);
        poly(c, [[112, 246], [188, 246], [176, 300], [124, 300]], '#2a3350'); for (let i = 0; i < 4; i++) box(c, 128, 258 + i * 10, 44, 4, '#5a6a90'); line(c, [[176, 290], [214, 310], [220, 352]], '#2a3350', 12);
        words(c, 'ACE', w / 2, 388, 72, '#1b2440'); for (const x of [40, 260]) { c.fillStyle = '#d8352f'; star(c, x, 366, 20); }
    },
    ace(c, w, h) { // an air show
        box(c, 0, 0, w, h, '#f2ead6'); c.save(); c.beginPath(); c.rect(14, 14, w - 28, 288); c.clip(); shade(c, w, 302, [[0, '#0f4f8a'], [0.7, '#4aa0cc'], [1, '#f6d49a']]); disc(c, 230, 246, 34, '#ffe9a0');
        for (const [x, y, k] of [[150, 128, '#f8f4e8'], [84, 196, '#f0a090'], [216, 196, '#f0a090']]) poly(c, [[x - 4, y + 40], [x + 4, y + 40], [x + 13, 310], [x - 13, 310]], k);
        jet(c, 154, 104, 1.2, 'rgba(10,30,60,0.35)'); jet(c, 150, 98, 1.2, '#d8352f'); jet(c, 84, 172, 0.88, '#fff'); jet(c, 216, 172, 0.88, '#fff'); poly(c, [[14, 302], [14, 272], [90, 284], [170, 268], [286, 286], [286, 302]], '#2e5a48'); c.restore();
        words(c, 'AIR SHOW', w / 2, 352, 52, '#1e2a44'); words(c, 'SATURDAY · 12:00', w / 2, 386, 25, '#d8352f'); box(c, 60, 398, 180, 4, '#1e2a44');
    },
    film(c, w, h) { // a film about a robot vacuum as big as a town
        shade(c, w, h, [[0, '#0e2a2c'], [0.55, '#2a7a6a'], [0.75, '#e8c04a'], [1, '#c8402a']]); const r = stream(9);
        for (let x = 0; x < w; x += 26) { const b = r(40, 110); box(c, x, 330 - b, 23, b, '#0c1a22'); for (let y = 336 - b; y < 322; y += 9) for (let q = 3; q < 18; q += 6) if (r() < 0.45) box(c, x + q, y, 3, 4, '#ffd27a'); }
        poly(c, [[128, 176], [20, 330], [90, 330]], 'rgba(255,90,70,0.45)'); poly(c, [[172, 176], [210, 330], [280, 330]], 'rgba(255,90,70,0.45)');
        disc(c, 150, 196, 112, '#10141c', 52); disc(c, 150, 186, 112, '#e8ecf2', 48); disc(c, 150, 178, 92, '#2b2d38', 34); disc(c, 150, 166, 34, '#e8ecf2', 15); for (const x of [122, 178]) { disc(c, x, 184, 16, '#ff3a2a', 9); disc(c, x, 184, 6, '#fff', 5); } for (let i = 0; i < 9; i++) poly(c, [[78 + i * 16, 226 - Math.abs(i - 4) * 1.6], [92 + i * 16, 226 - Math.abs(i - 4) * 1.6], [85 + i * 16, 244 - Math.abs(i - 4) * 2]], '#fff');
        words(c, 'IT CAME FROM', w / 2, 44, 26, '#ffe9a0'); words(c, 'THE DOCK', w / 2, 92, 54, '#ff5a3a'); box(c, 0, 330, w, 90, '#0c1016'); words(c, 'NO CRUMB IS SAFE', w / 2, 364, 24, '#fff'); words(c, 'IN CINEMAS FRIDAY', w / 2, 394, 18, '#ffb648');
    },
    level(c, w, h) { // the first level of a game that never was
        shade(c, w, h, [[0, '#4a7af0'], [1, '#a8d8ff']]); const P = 8, block = (x, y, k, n = 1) => { for (let i = 0; i < n; i++) { box(c, (x + i) * 2 * P, y * 2 * P, 2 * P, 2 * P, k); box(c, (x + i) * 2 * P, y * 2 * P, 2 * P, 2, 'rgba(255,255,255,0.35)'); box(c, (x + i) * 2 * P + 2 * P - 2, y * 2 * P, 2, 2 * P, 'rgba(0,0,0,0.3)'); } };
        for (const [x, y] of [[60, 40], [250, 28], [420, 52], [610, 34]]) { box(c, x, y, 72, 16, '#fff'); box(c, x + 16, y - 10, 38, 12, '#fff'); } for (const [x, s] of [[110, 5], [330, 7], [560, 6]]) for (let i = 0; i < s; i++) box(c, x - (s - i) * P, 176 - (i + 1) * P, (s - i) * 2 * P, P, '#5ac06a');
        for (let i = 0; i < 45; i++) if (i < 12 || (i > 14 && i < 30) || i > 32) { block(i, 11, '#7a4a2a'); block(i, 12, '#7a4a2a'); box(c, i * 16, 176, 16, 5, '#46b04a'); }
        block(7, 6, '#e8b03a', 3); block(17, 7, '#c8643a', 4); block(23, 5, '#e8b03a', 2); block(34, 8, '#c8643a', 1); block(35, 7, '#c8643a', 1); block(36, 6, '#c8643a', 1); for (const [x, y] of [[8, 4], [18, 5], [20, 5], [24, 3], [13, 6], [31, 6]]) { disc(c, x * 16 + 8, y * 16 + 8, 6, '#ffd84a', 7); box(c, x * 16 + 7, y * 16 + 4, 2, 8, '#fff'); }
        pixels(c, 330, 152, 3, '#a03a9a'); pixels(c, 440, 152, 3, '#a03a9a'); jet(c, 72, 92, 0.55, '#fff'); box(c, 688, 60, 4, 116, '#f4f1ea'); poly(c, [[688, 62], [650, 74], [688, 88]], PINK); words(c, 'LEVEL 1', 14, 22, 18, '#fff', 'monospace', 'left');
    },
    pizza(c, w, h) { box(c, 0, 0, w, h, '#d9b98a'); c.strokeStyle = '#c0392b'; c.lineWidth = 7; c.strokeRect(12, 12, w - 24, h - 24); poly(c, [[100, 158], [46, 62], [154, 62]], '#f2b83a'); line(c, [[46, 60], [100, 46], [154, 60]], '#b86a2a', 14); for (const [x, y] of [[82, 82], [116, 88], [100, 118]]) disc(c, x, y, 11, '#c8382a'); words(c, 'PIZZA', w / 2, 42, 30, '#c0392b'); words(c, 'LATE & HOT', w / 2, 184, 18, '#7a3a20'); disc(c, 160, 160, 16, 'rgba(120,70,20,0.25)'); },
    sign(c, w, h) { box(c, 0, 0, w, h, '#f6c62a'); c.strokeStyle = '#1a1a20'; c.lineWidth = 9; c.strokeRect(12, 12, w - 24, h - 24); words(c, 'DO NOT', w / 2, 62, 34, '#1a1a20'); words(c, 'DISTURB', w / 2, 98, 34, '#1a1a20'); pixels(c, 67, 112, 6, '#c8302a'); words(c, 'boss fight', w / 2, 180, 20, '#1a1a20'); },
    calendar(c, w, h) { box(c, 0, 0, w, h, '#f6f2e8'); box(c, 0, 0, w, 76, '#2f6fd8'); jet(c, 80, 40, 0.6, '#fff'); words(c, 'DECEMBER', w / 2, 98, 18, '#d8352f'); for (let i = 0; i < 31; i++) { const x = 18 + i % 7 * 21, y = 118 + Math.floor(i / 7) * 17; words(c, i + 1, x, y, 11, i % 7 > 4 ? '#d8352f' : '#333'); if (i < 23) line(c, [[x - 6, y - 9], [x + 6, y + 1]], 'rgba(40,90,200,0.7)', 1.6); } c.strokeStyle = '#d8352f'; c.lineWidth = 3; c.beginPath(); c.arc(64, 165, 10, 0, TAU); c.stroke(); },
    amp(c, w, h) { box(c, 0, 0, w, h, '#1a1b22'); words(c, 'VOLT 15', w / 2, 36, 32, '#f0dcae', 'serif'); },
    tag(c, w, h) { box(c, 0, 0, w, h, '#d8412f'); words(c, 'PLAYER 1', w / 2, 39, 28, '#fff', 'monospace'); },
    note(c, w, h) { box(c, 0, 0, w, h, '#ffe25a'); words(c, 'feed', w / 2, 32, 19, '#44402a'); words(c, 'the cat!', w / 2, 54, 19, '#44402a'); },
    ticket(c, w, h) { box(c, 0, 0, w, h, '#f0a0b8'); c.setLineDash([5, 5]); line(c, [[104, 4], [104, h - 4]], '#8a3050', 2); c.setLineDash([]); words(c, 'ARCADE', 52, 36, 21, '#8a3050'); words(c, 'ADMIT ONE', 52, 60, 14, '#8a3050'); pixels(c, 109, 32, 2.4, '#8a3050'); },
    ...Object.fromEntries(TITLES.map(([a, b, k, ink], i) => [`case${i}`, (c, w, h) => {
        const r = stream(30 + i); shade(c, w, h, [[0, ink], [0.35, k], [1, '#14122a']]); box(c, 0, 0, w, 20, '#22232c'); words(c, 'MEGA DECK', w / 2, 15, 13, '#fff');
        if (i === 0) { disc(c, 75, 118, 34, '#f0c070'); c.fillStyle = '#fff8e0'; star(c, 75, 118, 24); } else if (i === 1) { disc(c, 100, 90, 30, '#fff6d0'); box(c, 30, 122, 74, 22, '#f6c62a'); box(c, 46, 106, 40, 18, '#f6c62a'); disc(c, 46, 146, 9, '#14122a'); disc(c, 88, 146, 9, '#14122a'); } else if (i === 2) { poly(c, [[10, 160], [40, 84], [66, 140], [100, 78], [142, 160]], '#14122a'); disc(c, 75, 146, 16, ink); disc(c, 75, 146, 7, '#14122a'); }
        else if (i === 3) { box(c, 26, 124, 98, 18, '#14122a'); box(c, 44, 106, 58, 18, '#e8e0f8'); for (let q = 0; q < 4; q++) disc(c, 54 + q * 13, 115, 3.4, AMBER); for (let q = 0; q < 5; q++) line(c, [[10 + q * 28, 152], [24 + q * 28, 148]], CYAN, 3); } else if (i === 4) { disc(c, 75, 122, 30, '#f4e8f0', 27); disc(c, 75, 106, 26, '#b85aa0', 13); for (const q of [-14, 0, 14]) line(c, [[75, 98], [75 + q, 70]], '#5ac06a', 7); disc(c, 65, 126, 4, '#222'); disc(c, 85, 126, 4, '#222'); }
        else { for (let q = 0; q < 16; q++) box(c, 35 + q % 4 * 20, 82 + (q >> 2) * 20, 20, 20, (q + (q >> 2)) % 2 ? '#14122a' : '#eafff8'); disc(c, 75, 112, 18, k); disc(c, 68, 110, 4, '#fff'); disc(c, 82, 110, 4, '#fff'); }
        speckle(c, w, 60, r, 14, ['rgba(255,255,255,0.7)'], 0.6, 1.8); words(c, a, w / 2, 48, 29, '#fff'); words(c, b, w / 2, 72, 24, '#fff'); box(c, 8, 176, 36, 16, '#fff'); words(c, '1–2 P', 26, 189, 11, '#222');
    }])),
    ...Object.fromEntries(SPINES.map(([s, k, ink], i) => [`spine${i}`, (c, w, h) => { box(c, 0, 0, w, h, k); box(c, 0, 0, 3, h, 'rgba(255,255,255,0.25)'); box(c, w - 4, 0, 4, h, 'rgba(0,0,0,0.25)'); box(c, 0, i < 6 ? 0 : 14, w, i < 6 ? 16 : 3, i < 6 ? '#22232c' : ink); if (i > 5) box(c, 0, h - 18, w, 3, ink); c.save(); c.translate(w / 2 + 6, h / 2 + 4); c.rotate(-Math.PI / 2); words(c, s, 0, 0, 18, ink); c.restore(); }])),
    ...Object.fromEntries([['#7ac0e8', 0], ['#f0a060', 1], ['#7a6ac0', 2], ['#8ac07a', 3]].map(([k, i]) => [`photo${i}`, (c, w, h) => {
        box(c, 0, 0, w, h, '#f8f6f0'); c.save(); c.beginPath(); c.rect(7, 7, w - 14, h - 26); c.clip(); box(c, 0, 0, w, h, k);
        if (i === 0) { box(c, 0, 62, w, 40, '#f0dca8'); jet(c, 66, 38, 0.5, '#fff'); } else if (i === 1) { disc(c, 65, 52, 22, '#f0f0f0'); poly(c, [[47, 40], [50, 18], [62, 34]], '#f0f0f0'); poly(c, [[83, 40], [80, 18], [68, 34]], '#f0f0f0'); disc(c, 57, 50, 3.4, '#222'); disc(c, 73, 50, 3.4, '#222'); poly(c, [[61, 58], [69, 58], [65, 63]], '#e87a8a'); } else if (i === 2) { for (const [x, q] of [[42, '#f0c8a0'], [88, '#c88a5a']]) { disc(c, x, 44, 13, q); disc(c, x, 82, 24, x < 60 ? PINK : CYAN, 26); disc(c, x, 34, 14, '#3a2a20', 7); } } else { poly(c, [[14, 84], [56, 28], [98, 84]], '#5a7a5a'); poly(c, [[44, 44], [56, 28], [68, 44]], '#fff'); box(c, 84, 62, 26, 20, '#e0533c'); }
        c.restore();
    }])),
    mat(c, w, h) { shade(c, w, h, [[0, '#1c1640'], [0.5, '#3a2470'], [1, '#17335a']], true); const r = stream(12); speckle(c, w, h, r, 90, ['#fff', '#c9b8ff'], 0.5, 1.6); for (let i = 0; i < 7; i++) line(c, [[-20 + i * 100, 210], [90 + i * 100, -10]], i % 2 ? 'rgba(47,224,255,0.22)' : 'rgba(255,61,154,0.22)', 16); disc(c, 452, 78, 46, '#ff7ab8'); disc(c, 466, 90, 44, 'rgba(60,20,90,0.45)'); c.save(); c.translate(452, 80); c.rotate(-0.35); c.strokeStyle = '#ffe0b0'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 84, 17, 0, 0.3, Math.PI - 0.3); c.stroke(); c.restore(); jet(c, 90, 110, 1.1, '#e8e4ff'); },
    deck(c, w, h) { box(c, 0, 0, w, h, '#17181e'); const r = stream(13); for (let i = 0; i < 2600; i++) box(c, r(0, w), r(0, h), 1.6, 1.6, i % 2 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.4)'); line(c, [[70, 86], [110, 26], [146, 74], [190, 22], [232, 84], [276, 28], [350, 60]], LIME, 9); pixels(c, 330, 26, 5, PINK); },
    ...Object.fromEntries([0, 1, 2, 3].map(i => [`label${i}`, (c, w, h) => { const [a, b, k, ink] = TITLES[(i + 2) % 6]; box(c, 0, 0, w, h, k); poly(c, [[0, h], [w, 26], [w, h]], ink); words(c, a, w / 2, 28, 18, '#fff'); words(c, b, w / 2, 76, 18, k); }])),
    page(c, w, h) { box(c, 0, 0, w, h, '#f6f2e6'); for (let y = 24; y < h; y += 13) box(c, 0, y, w, 1, 'rgba(90,130,200,0.5)'); box(c, w / 2 - 1, 0, 3, h, 'rgba(90,70,60,0.35)'); jet(c, 66, 74, 0.9, '#4a6ac0'); words(c, 'LEVEL 7:', 194, 34, 17, '#c8302a'); words(c, 'up up left', 194, 60, 15, '#333'); words(c, 'then BOOST', 194, 86, 15, '#333'); line(c, [[150, 150], [172, 120], [196, 156], [220, 112], [244, 140]], '#3a9a5a', 4); pixels(c, 30, 140, 5, '#a03a9a'); words(c, '!!!', 110, 170, 26, '#c8302a'); },
    chips(c, w, h) { shade(c, w, h, [[0, '#d8352f'], [0.6, '#f0862e'], [1, '#f6c62a']]); for (let i = 0; i < 8; i++) line(c, [[i * 22, 0], [i * 22 + 8, h]], 'rgba(255,255,255,0.12)', 5); box(c, 0, 0, w, 11, '#e8e8ee'); box(c, 0, h - 11, w, 11, '#e8e8ee'); words(c, 'CRUNCH', w / 2, 60, 32, '#fff'); disc(c, 75, 122, 38, '#ffe08a', 28); disc(c, 82, 126, 28, 'rgba(200,130,30,0.35)', 18); },
    cork(c, w, h) { box(c, 0, 0, w, h, '#c08a56'); speckle(c, w, h, stream(14), 900, ['rgba(90,54,26,0.5)', 'rgba(240,200,150,0.5)', 'rgba(130,80,40,0.5)'], 0.8, 2.4); },
};
export function decals(list) {
    const map = painted(W, H, c => { for (const [name, paint] of Object.entries(PAINT)) { const [x, y, w, h] = CELLS[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); paint(c, w, h); c.restore(); } });
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Euler();
    for (const { name, at, w, h, rx = 0, ry = 0, rz = 0 } of list) {
        const [sx, sy, sw, sh] = CELLS[name]; e.set(rx, ry, rz, 'YXZ'); n.set(0, 0, 1).applyEuler(e);
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyEuler(e); pos.push(at[0] + v.x, F + at[1] + v.y, at[2] + v.z); nor.push(n.x, n.y, n.z); uv.push((sx + 1.5 + a * (sw - 3)) / W, 1 - (sy + 1.5 + (1 - b) * (sh - 3)) / H); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // Partly shining by themselves, so that the posters can be read in the dark
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, color: 0xa8a8b0, emissive: 0x8c8c98, emissiveMap: map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; return m;
}

// --- The monitor --------------------------------------------------------------------------------------------------------------
/** The invaders sway and come down a step at a time, the ship shoots them one after another, then the next wave comes. */
export function arcade() {
    const w = 384, h = 208, sky = Array.from({ length: 60 }, (_, i) => [i * 97 % w, i * 61 % h, 1 + i % 3 * 0.5, 6 + i % 3 * 9]), order = [7, 12, 3, 10, 1, 14, 5, 8, 0, 11, 6, 13, 2, 9, 4], WAVE = order.length * 0.9 + 3;
    let c; const map = canvasTexture(w, h, ctx => { c = ctx; }); map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const place = (i, t) => [40 + i % 5 * 56 + Math.sin(t * 0.9) * 26, 34 + Math.floor(i / 5) * 30 + Math.floor(t / 4) * 5];
    function draw(t) {
        const wave = Math.floor(t / WAVE), q = t - wave * WAVE, dead = Math.floor(q / 0.9), k = q / 0.9 - dead, next = order[Math.min(dead, 14)], hit = dead < 15;
        shade(c, w, h, [[0, '#120a3a'], [1, '#3b1670']]); for (const [x, y, s, v] of sky) box(c, x, (y + t * v) % h, s, s * 1.6, 'rgba(255,255,255,0.75)');
        for (let j = dead; j < 15; j++) { const i = order[j], [x, y] = place(i, q); pixels(c, x, y + (Math.floor(t * 2.5) + i) % 2 * 1.6, 3.2, [PINK, LIME, CYAN][Math.floor(i / 5)]); }
        const [ax, ay] = place(next, q), [bx] = place(order[Math.max(0, Math.min(dead, 15) - 1)], q), x = hit ? bx + (ax - bx) * Math.min(1, k * 1.7) + 17 : w / 2; jet(c, x, 180, 0.42, '#fff'); poly(c, [[x - 4, 202], [x + 4, 202], [x, 206 + t * 30 % 5]], AMBER);
        if (hit && k > 0.6) box(c, ax + 15.5, 160 - (k - 0.6) / 0.4 * (160 - ay - 14), 4, 11, AMBER);
        if (dead > 0 && dead <= 15 && k < 0.35) { const [ex, ey] = place(order[dead - 1], q); for (let a = 0; a < 8; a++) box(c, ex + 17 + Math.cos(a * 0.785) * (6 + k * 60) - 2, ey + 13 + Math.sin(a * 0.785) * (6 + k * 60) - 2, 4, 4, a % 2 ? '#fff' : AMBER); }
        if (!hit) words(c, `WAVE ${wave % 9 + 2}`, w / 2, 100, 30, Math.floor(t * 4) % 2 ? '#fff' : CYAN, 'monospace');
        words(c, `SCORE ${String(13370 + wave * 1500 + Math.min(dead, 15) * 100).padStart(6, '0')}`, 12, 22, 17, '#fff', 'monospace', 'left'); words(c, '×3', w - 12, 22, 17, '#fff', 'monospace', 'right'); map.needsUpdate = true;
    }
    return { map, draw };
}
