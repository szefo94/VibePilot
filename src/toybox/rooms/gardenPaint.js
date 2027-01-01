/**
 * Everything painted in the night garden. The pictures follow the graphics level: on medium and low they are drawn smaller, for phones.
 *
 *   lawn()                    a repeating picture of mown grass; ground(HALF): red its light and dark, green where it is bare earth, blue what the lamps give it
 *   blanket()                 the picnic blanket · canvas(): { map, glow } the tent's cloth, and the lamp and the bear behind it
 *   sprig()                   a twig of apple leaves with nothing round it · windows(): four lit windows of the house side by side, the last one the television's
 *   china()                   a plate (left half), a border for cups (right, above) and plain glaze (right, below)
 *   plate(), stamp()          the Mother Saucer's plate from above; from below, with the mark of the works; these three say where ink and gold are
 *   bottom()                  what is printed on the floor of the paddling pool
 *   pictures()                one sheet of small flat things; CELL says where each lies: [u, v, w, h]
 * Nothing three.js is built when this module loads.
 */
import { quality } from '../../core/quality.js';
import { canvasTexture, speckle, star, stream } from '../../world/roomKit.js';
import { LAMPS } from './gardenLight.js';
import { GARDEN, NIGHT_GARDEN, TENT } from './gardenMap.js';

const TAU = Math.PI * 2, SCALE = { high: 1, medium: 0.7 };
const tex = (w, h, paint, repeat) => { const k = SCALE[quality().name] ?? 0.5; return canvasTexture(Math.round(w * k), Math.round(h * k), c => { c.scale(k, k); paint(c, w, h); }, repeat); };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r, turn = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, turn, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const fade = (c, x, y, r, color, k, ry = r) => { c.save(); c.translate(x, y); c.scale(1, ry / r); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${color},${k})`); g.addColorStop(0.5, `rgba(${color},${k * 0.45})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); };
const HAND = '"Comic Sans MS", "Chalkboard SE", "Comic Neue", cursive';
const text = (c, s, x, y, size, color, font = HAND) => { c.font = `700 ${size}px ${font}`; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };

// --- The ground ---------------------------------------------------------------------------------------------------------------------
export const lawn = () => tex(768, 768, (c, S) => {
    const r = stream(3), wrap = (x, y, q, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -q && x + dx < S + q && y + dy > -q && y + dy < S + q) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); } };
    box(c, 0, 0, S, S, '#53803f'); for (let i = 0; i < 60; i++) { const q = r(40, 120), k = i % 2; wrap(r(0, S), r(0, S), q, () => fade(c, 0, 0, q, k ? '60,96,48' : '132,160,84', 0.4)); }
    for (let i = 0; i < 17000; i++) { const a = r(0, TAU), l = r(6, 17), x = r(0, S), y = r(0, S); c.strokeStyle = `hsla(${r(82, 112)}, ${r(26, 46)}%, ${r(20, 58)}%, 0.62)`; c.lineWidth = r(0.9, 2); wrap(x, y, 18, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * l * 0.5 + 2, Math.sin(a) * l * 0.5, Math.cos(a + 0.4) * l, Math.sin(a + 0.4) * l); c.stroke(); }); }
    for (let i = 0; i < 90; i++) { const q = r(2.6, 4.6), hue = r(104, 126), light = r(32, 46); wrap(r(0, S), r(0, S), 11, () => { for (let k = 0; k < 3; k++) disc(c, Math.cos(k * 2.1) * q, Math.sin(k * 2.1) * q, q, `hsl(${hue}, 32%, ${light}%)`); }); }
    for (let i = 0; i < 16; i++) wrap(r(0, S), r(0, S), 9, () => { for (let k = 0; k < 9; k++) disc(c, Math.cos(k * 0.7) * 4, Math.sin(k * 0.7) * 4, 2.3, '#f6f3e6', 1.1, k * 0.7); disc(c, 0, 0, 2.2, '#efc542'); }); // (daisies)
}, [1, 1]);
export function ground(HALF) {
    const t = tex(1024, 1024, (c, S) => {
        const X = v => (v / HALF + 1) / 2 * S, k = S / 2 / HALF, r = stream(12), F = NIGHT_GARDEN.arena.floor; c.fillStyle = 'rgb(150,0,0)'; c.fillRect(0, 0, S, S);
        for (let i = -12; i < 12; i++) if (i % 2) box(c, X(i * 84), 0, 84 * k, S, 'rgb(196,0,0)'); // the mower went up and down
        for (let i = 0; i < 150; i++) fade(c, r(0, S), r(0, S), r(20, 80), i % 2 ? '235,0,0' : '80,0,0', 0.22);
        // Dark where the moon does not reach: under the tree, along the fence, round whatever stands
        const [tx, tz] = GARDEN.tree; for (let i = 0; i < 60; i++) { const a = r(0, TAU), q = Math.sqrt(r()) * 190; fade(c, X(tx - 60 + Math.cos(a) * q), X(tz + 70 + Math.sin(a) * q), r(16, 44), '30,0,0', 0.36); }
        for (const s of NIGHT_GARDEN.arena.solids) { const low = s.y0 ?? s.min?.[1] ?? s.c[1] - (s.r ?? s.half[1]); if (low > F + 60) continue; const x = s.cx ?? s.c?.[0] ?? (s.min[0] + s.max[0]) / 2, z = s.cz ?? s.c?.[2] ?? (s.min[2] + s.max[2]) / 2, a = s.r ?? (s.max ? (s.max[0] - s.min[0]) / 2 : 40), b = s.r ?? (s.max ? (s.max[2] - s.min[2]) / 2 : 40); fade(c, X(x), X(z), (a * 1.5 + 34) * k, '20,0,0', 0.62, (b * 1.5 + 34) * k); }
        fade(c, X(TENT.x), X(TENT.z), 250 * k, '30,0,0', 0.6, 240 * k); for (const s of [-1, 1]) { const g = c.createLinearGradient(X(s * 890), 0, X(s * 780), 0); g.addColorStop(0, 'rgba(50,0,0,0.75)'); g.addColorStop(1, 'rgba(50,0,0,0)'); c.fillStyle = g; c.fillRect(Math.min(X(s * 890), X(s * 780)), 0, 110 * k, S); const v = c.createLinearGradient(0, X(s * 845), 0, X(s * 740)); v.addColorStop(0, 'rgba(50,0,0,0.75)'); v.addColorStop(1, 'rgba(50,0,0,0)'); c.fillStyle = v; c.fillRect(0, Math.min(X(s * 845), X(s * 740)), S, 105 * k); }
        // Bare earth: beds along the fence, the fireplace, the trodden ground by the tent, the tap and along the path (added to the green of the picture)
        c.globalCompositeOperation = 'lighter'; const soil = (x, z, q, a = 0.8) => fade(c, X(x), X(z), q * k, '0,255,0', a);
        for (let i = 0; i < 110; i++) { const u = -880 + i * 16; for (const s of [-1, 1]) { soil(s * (868 + r(-6, 8)), u * 0.94, r(24, 36), 0.7); if (s < 0 || Math.abs(u - 360) > 80) soil(u, s * (822 + r(-6, 8)), r(24, 36), 0.7); } }
        for (let i = 0; i < 26; i++) { const a = r(0, TAU); soil(-300 + Math.cos(a) * 46, 530 + Math.sin(a) * 46, r(20, 46), 0.2); soil(GARDEN.tap[0] - 20 + r(-34, 34), GARDEN.tap[2] + r(-30, 30), r(14, 30), 0.12); soil(TENT.x + r(-90, 90), TENT.z + 170 + r(-30, 40), r(20, 44), 0.12); soil(tx + Math.cos(a) * 52, tz + Math.sin(a) * 52, r(20, 40), 0.14); }
        // The light of the lamps on the grass, in the blue: worked out here once, not in every pixel of every frame
        for (const { at: [x, y, z], r: reach, k: bright } of LAMPS) { if (reach <= y) continue; const R = Math.sqrt(reach * reach - y * y), g = c.createRadialGradient(X(x), X(z), 0, X(x), X(z), R * k); for (let i = 0; i <= 16; i++) { const d = Math.hypot(i / 16 * R, y); g.addColorStop(i / 16, `rgba(0,0,255,${Math.min(1, bright / 3 * Math.max(0, 1 - d / reach) ** 2 * (y / d + 0.35) / 1.35)})`); } c.fillStyle = g; c.fillRect(X(x) - R * k, X(z) - R * k, 2 * R * k, 2 * R * k); }
    });
    t.colorSpace = THREE.NoColorSpace; return t;
}

// --- Cloth ----------------------------------------------------------------------------------------------------------------------------
export const blanket = () => tex(1024, 820, (c, w, h) => {
    const r = stream(21), n = 10, q = w / n; box(c, 0, 0, w, h, '#f0e8d4');
    for (const across of [0, 1]) for (let i = 0; i * q < (across ? h : w); i++) { c.fillStyle = 'rgba(190,40,38,0.62)'; if (across) c.fillRect(0, i * q, w, q / 2); else c.fillRect(i * q, 0, q / 2, h); c.fillStyle = 'rgba(28,60,110,0.55)'; if (across) c.fillRect(0, i * q + q * 0.73, w, 5); else c.fillRect(i * q + q * 0.73, 0, 5, h); }
    for (let y = 0; y < h; y += 4) box(c, 0, y, w, 1.6, 'rgba(60,20,20,0.1)'); for (let x = 0; x < w; x += 4) box(c, x, 0, 1.6, h, 'rgba(255,250,235,0.13)'); // the weave
    speckle(c, w, h, r, 260, ['rgba(150,100,50,0.5)', 'rgba(230,190,120,0.7)'], 1, 2.6); disc(c, 760, 640, 44, 'rgba(120,20,60,0.2)', 36); disc(c, 800, 680, 15, 'rgba(120,20,60,0.22)');
    c.strokeStyle = '#a82a2a'; c.lineWidth = 26; c.strokeRect(13, 13, w - 26, h - 26); c.setLineDash([14, 10]); c.strokeStyle = 'rgba(255,240,215,0.8)'; c.lineWidth = 3; c.strokeRect(20, 20, w - 40, h - 40); c.setLineDash([]);
});
/** u runs along the ridge; v from one edge at the grass over the ridge (0.5) to the other. */
export function canvas() {
    const W = 1024, H = 1024, stripes = 8;
    const map = tex(W, H, (c, w, h) => {
        const r = stream(17); for (let i = 0; i < stripes; i++) box(c, i * w / stripes, 0, w / stripes + 1, h, i % 2 ? '#eadfc2' : '#cf6a36');
        for (let i = 0; i < 80; i++) fade(c, r(0, w), r(0, h), r(40, 130), i % 2 ? '80,50,30' : '255,240,210', 0.1); for (let y = 0; y < h; y += 4) box(c, 0, y, w, 1.6, 'rgba(70,40,24,0.09)'); for (let x = 0; x < w; x += 4) box(c, x, 0, 1.4, h, 'rgba(255,245,225,0.07)');
        for (let i = 1; i < stripes; i++) { const x = i * w / stripes; box(c, x - 3, 0, 6, h, 'rgba(70,34,16,0.28)'); c.setLineDash([9, 7]); for (const d of [-7, 7]) line(c, [[x + d, 0], [x + d, h]], 'rgba(255,246,224,0.42)', 2); c.setLineDash([]); }
        for (const y of [0, h]) fade(c, w / 2, y, w * 0.6, '70,84,40', 0.6, 90); box(c, 0, h / 2 - 9, w, 18, 'rgba(90,44,22,0.4)'); // damp at the hem; the ridge
        // Patches, sewn on by three different grandmothers
        for (const [x, y, q, color, dot, turn] of [[150, 250, 74, '#4a7a94', '#f0e8d4', 0.2], [860, 190, 60, '#d8a83a', '#9a4a2a', -0.15], [700, 800, 82, '#7a9a58', '#f4f0dc', 0.1], [250, 760, 56, '#b84a5a', '#f6dcd4', -0.25]]) { c.save(); c.translate(x, y); c.rotate(turn); box(c, -q / 2, -q / 2, q, q, color); for (let i = 0; i < 16; i++) disc(c, (i % 4 - 1.5) * q * 0.24, (Math.floor(i / 4) - 1.5) * q * 0.24, q * 0.06, dot); c.setLineDash([8, 6]); c.strokeStyle = 'rgba(40,20,14,0.75)'; c.lineWidth = 3.4; c.strokeRect(-q / 2 + 3, -q / 2 + 3, q - 6, q - 6); c.setLineDash([]); c.restore(); }
        for (const [y, up] of [[262, 1], [762, -1]]) { c.save(); c.translate(512, y); c.scale(1, up); disc(c, 0, 0, 92, '#26396a'); c.strokeStyle = '#f0d27a'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 82, 0, TAU); c.stroke(); c.fillStyle = '#ffd86a'; star(c, 0, 0, 54); c.restore(); }
    });
    const glow = tex(512, 512, (c, w, h) => {
        box(c, 0, 0, w, h, '#1c0a02'); for (const y of [0.24, 0.76]) { fade(c, w * 0.46, h * y, 250, '255,150,60', 0.95, 170); fade(c, w * 0.46, h * y, 90, '255,214,140', 0.8); } for (let i = 0; i < stripes; i += 2) box(c, i * w / stripes, 0, w / stripes, h, 'rgba(90,20,0,0.36)');
        // The shadow of whoever reads in there: a bear with a book (the grass is at the outer edges)
        for (const [y, up] of [[h * 0.09, -1], [h * 0.91, 1]]) { c.save(); c.translate(w * 0.66, y); c.scale(1.25, up * 1.25); c.globalAlpha = 0.72; const INK = '#2a0d04'; disc(c, 0, -28, 27, INK, 31); disc(c, 0, -72, 22, INK); for (const s of [-1, 1]) { disc(c, s * 17, -90, 8.5, INK); disc(c, s * 24, -4, 11, INK, 9); } poly(c, [[-52, -52], [-24, -44], [-24, -14], [-52, -24]], INK); disc(c, -20, -34, 12, INK, 7); c.restore(); }
    });
    return { map, glow };
}

// --- Leaves ------------------------------------------------------------------------------------------------------------------------------
export function sprig() {
    const t = tex(256, 256, c => {
        const r = stream(3); c.clearRect(0, 0, 256, 256); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; line(c, [[128, 128], [128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96]], '#8a7a60', 3); }
        for (let i = 0; i < 84; i++) { const a = r(0, TAU), d = Math.sqrt(r()) * 100, l = r(17, 27), v = Math.round(r(140, 255)); c.save(); c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); c.rotate(a + r(-0.9, 0.9)); c.fillStyle = `rgb(${v},${v},${Math.round(v * 0.9)})`; c.beginPath(); c.moveTo(-l * 0.5, 0); c.bezierCurveTo(-l * 0.3, -l * 0.5, l * 0.3, -l * 0.42, l * 0.6, 0); c.bezierCurveTo(l * 0.3, l * 0.42, -l * 0.3, l * 0.5, -l * 0.5, 0); c.fill(); line(c, [[-l * 0.5, 0], [l * 0.5, 0]], 'rgba(60,76,40,0.4)', 1.2); c.restore(); }
    });
    t.colorSpace = THREE.NoColorSpace; return t;
}

// --- The house -----------------------------------------------------------------------------------------------------------------------------
export const windows = () => tex(1024, 256, (c, w, h) => {
    const room = (i, light, dark, paint) => { c.save(); c.translate(i * 256, 0); c.beginPath(); c.rect(0, 0, 256, 256); c.clip(); const g = c.createRadialGradient(128, 90, 10, 128, 110, 210); g.addColorStop(0, light); g.addColorStop(1, dark); c.fillStyle = g; c.fillRect(0, 0, 256, 256); paint(); c.restore(); };
    const drape = (color, wide) => { for (const s of [0, 1]) for (let i = 0; i < 6; i++) { const x = s ? 256 - (i + 1) * wide / 6 : i * wide / 6; box(c, x, 0, wide / 6 + 1, 256, color); box(c, x, 0, wide / 14, 256, 'rgba(60,20,10,0.2)'); } }, INK = 'rgba(70,34,20,0.86)';
    room(0, '#ffeeb4', '#e8963e', () => { line(c, [[128, 0], [128, 46]], INK, 3); poly(c, [[96, 76], [112, 44], [144, 44], [160, 76]], INK); fade(c, 128, 92, 90, '255,250,210', 0.8); disc(c, 170, 140, 21, INK); disc(c, 176, 122, 13, INK); poly(c, [[132, 256], [140, 180], [160, 160], [186, 162], [204, 190], [208, 256]], INK); poly(c, [[112, 196], [134, 196], [131, 220], [115, 220]], INK); for (let i = 0; i < 3; i++) line(c, [[118 + i * 5, 188], [115 + i * 5, 176], [119 + i * 5, 164]], 'rgba(255,255,255,0.35)', 2); drape('rgba(196,74,54,0.72)', 46); }); // somebody with a cup of tea
    room(1, '#ffe6a4', '#d8842e', () => { box(c, 0, 196, 256, 60, INK); for (const [x, q] of [[60, 1], [128, 1.25], [196, 0.9]]) { poly(c, [[x - 15 * q, 168], [x + 15 * q, 168], [x + 11 * q, 198], [x - 11 * q, 198]], '#8a3a22'); for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.34; c.save(); c.translate(x, 168); c.rotate(a); disc(c, 24 * q, 0, 22 * q, 'rgba(60,70,30,0.9)', 5 * q); c.restore(); } } for (let y = 0; y < 60; y += 12) for (let x = (y / 12 % 2) * 8; x < 256; x += 16) disc(c, x, y, 5, 'rgba(255,250,230,0.5)'); }); // flower pots under a lace curtain
    room(2, '#ffd9a0', '#c8742c', () => { for (const [x, y, q] of [[60, 60, 11], [110, 92, 8], [160, 54, 13], [206, 86, 9]]) { line(c, [[x, 0], [x, y]], INK, 2); c.fillStyle = '#fff3c0'; star(c, x, y + q, q * 1.5); } box(c, 0, 210, 256, 46, INK); disc(c, 84, 196, 26, INK, 22); disc(c, 84, 166, 17, INK); for (const s of [-1, 1]) disc(c, 84 + s * 13, 152, 6.5, INK); poly(c, [[150, 212], [150, 132], [166, 110], [182, 132], [182, 212]], INK); drape('rgba(60,110,140,0.6)', 38); }); // the children's room
    room(3, '#e4f2ff', '#4a78b8', () => { box(c, 0, 200, 256, 56, 'rgba(14,20,44,0.9)'); disc(c, 96, 190, 25, 'rgba(14,20,44,0.9)', 29); disc(c, 160, 196, 22, 'rgba(14,20,44,0.9)', 24); drape('rgba(30,44,84,0.8)', 40); }); // two heads before the television
});

// --- China ------------------------------------------------------------------------------------------------------------------------------------
/** On china the ink is red, gold is green and the glaze is black: gardenChina.js makes colours of them, so that one picture does for every ink. */
const INK = '#f00', GOLD = '#0f0', GLAZE = '#000', once = new Map();
const kept = (key, make) => { const name = key + quality().name; if (!once.has(name)) once.set(name, make()); return once.get(name); }, mask = t => { t.colorSpace = THREE.NoColorSpace; return t; };
/** A flower of the "onion" pattern, its stem towards +y. */
function onion(c, q) {
    c.save(); c.strokeStyle = c.fillStyle = INK; c.lineWidth = q * 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, q * 1.1); c.quadraticCurveTo(-q * 0.24, q * 0.5, 0, 0); c.stroke();
    for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(0, q * 0.8); c.bezierCurveTo(q * 0.3, q * 0.72, q * 0.62, q * 0.6, q * 0.7, q * 0.24); c.bezierCurveTo(q * 0.4, q * 0.3, q * 0.12, q * 0.44, 0, q * 0.8); c.fill(); c.restore(); }
    for (let k = 0; k < 7; k++) { c.save(); c.rotate((k - 3) * 0.48); c.globalAlpha = 0.75; c.beginPath(); c.ellipse(0, -q * 0.42, q * 0.17, q * 0.38, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = GLAZE; c.beginPath(); c.arc(0, -q * 0.06, q * 0.15, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(0, -q * 0.06, q * 0.08, 0, TAU); c.fill(); c.restore();
}
/** A round plate of radius R about the origin. */
function dish(c, R, n) {
    disc(c, 0, 0, R, GLAZE); const ring = (r, w, color = INK, a = 1) => { c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.globalAlpha = 1; };
    ring(R * 0.965, R * 0.07, GOLD); ring(R * 0.9, R * 0.018); ring(R * 0.62, R * 0.022); ring(R * 0.59, R * 0.008); ring(R * 0.76, R * 0.2, INK, 0.1);
    for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * TAU); c.translate(0, -R * 0.79); onion(c, R * 0.105); c.restore(); c.save(); c.rotate((i + 0.5) / n * TAU); c.fillStyle = INK; for (const [y, q] of [[-0.845, 0.018], [-0.8, 0.024], [-0.75, 0.018]]) { c.beginPath(); c.arc(0, R * y, R * q, 0, TAU); c.fill(); } c.restore(); }
    for (let i = 0; i < n * 4; i++) { c.save(); c.rotate(i / n / 4 * TAU); c.fillStyle = INK; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(-R * 0.03, -R * 0.62); c.quadraticCurveTo(0, -R * 0.69, R * 0.03, -R * 0.62); c.fill(); c.restore(); }
}
export const china = () => kept('china', () => mask(tex(1024, 512, (c, w, h) => {
    box(c, 0, 0, w, h, GLAZE); c.save(); c.translate(256, 256); dish(c, 255, 9); c.restore();
    c.save(); c.translate(512, 0); box(c, 0, 10, 512, 7, GOLD); box(c, 0, 24, 512, 3, INK); box(c, 0, 236, 512, 5, INK); for (let i = 0; i < 4; i++) { c.save(); c.translate(64 + i * 128, 122); onion(c, 60); c.restore(); c.fillStyle = INK; for (const [y, q] of [[60, 4], [78, 6], [98, 4]]) { c.beginPath(); c.arc(i * 128 + (i ? 0 : 512), y, q, 0, TAU); c.fill(); if (!i) { c.beginPath(); c.arc(0, y, q, 0, TAU); c.fill(); } } } for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(i * 32, 236); c.quadraticCurveTo(i * 32 + 16, 210, i * 32 + 32, 236); c.globalAlpha = 0.7; c.fill(); c.globalAlpha = 1; } c.restore();
})));
export const plate = () => kept('plate', () => mask(tex(1024, 1024, (c, w) => { box(c, 0, 0, w, w, GLAZE); c.save(); c.translate(w / 2, w / 2); dish(c, w / 2, 14); c.restore(); })));
export const stamp = () => kept('stamp', () => mask(tex(768, 768, (c, w) => {
    const R = 512, r = stream(5); box(c, 0, 0, w, w, GLAZE); c.save(); c.scale(w / 1024, w / 1024); c.translate(R, R); for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(255,0,0,${r(0.04, 0.12)})`; c.lineWidth = r(1, 4); c.beginPath(); c.arc(0, 0, r(R * 0.46, R), 0, TAU); c.stroke(); }
    for (const [q, lw] of [[0.955, 24], [0.9, 5], [0.52, 6]]) { c.strokeStyle = lw > 20 ? GOLD : INK; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, R * q, 0, TAU); c.stroke(); }
    c.font = '700 52px Georgia, serif'; c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; const round = 'PORCELANA „DROGA MLECZNA”  ★  NIE MYĆ W ZMYWARCE  ★  '; for (let i = 0; i < round.length; i++) { c.save(); c.rotate(i / round.length * TAU); c.translate(0, -R * 0.72); c.fillText(round[i], 0, 0); c.restore(); }
    for (let i = 0; i < 24; i++) { c.save(); c.rotate((i + 0.5) / 24 * TAU); c.translate(0, -R * 0.6); c.fillStyle = INK; if (i % 2) star(c, 0, 0, 13); else { c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill(); } c.restore(); } c.restore();
})));

// --- The pool ------------------------------------------------------------------------------------------------------------------------------------
export function bottom() {
    const t = tex(512, 512, (c, w) => {
        box(c, 0, 0, w, w, '#7fd3ea'); c.translate(w / 2, w / 2); for (let i = 5; i > 0; i--) disc(c, 0, 0, i * 52, i % 2 ? '#5fc0e0' : '#86d8ee'); const r = stream(9);
        for (let i = 0; i < 9; i++) { c.save(); c.rotate(i / 9 * TAU); c.translate(0, -176); c.rotate(i % 2 ? 0.3 : Math.PI - 0.3); const col = ['#f08a3a', '#f2c23a', '#e0586a'][i % 3]; disc(c, 0, 0, 32, col, 18); poly(c, [[-26, 0], [-50, -17], [-45, 0], [-50, 17]], col); for (const x of [-8, 6]) line(c, [[x, -13], [x - 4, 0], [x, 13]], 'rgba(255,255,255,0.7)', 4); disc(c, 19, -5, 5, '#fff'); disc(c, 20, -5, 2.6, '#1c2440'); c.restore(); }
        for (let i = 0; i < 26; i++) { const a = r(0, TAU), q = r(70, 236); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2.6; c.beginPath(); c.arc(Math.cos(a) * q, Math.sin(a) * q, r(4, 10), 0, TAU); c.stroke(); } c.fillStyle = '#f2c23a'; star(c, 0, 0, 56); c.fillStyle = '#f08a3a'; star(c, 0, 0, 34);
    });
    return t;
}

// --- Small flat things -----------------------------------------------------------------------------------------------------------------------------
export const CELL = Object.freeze({ stars: [0, 0, 0.5, 0.5], comic: [0.5, 0, 0.25, 0.375], letter: [0.75, 0, 0.25, 0.375], rules: [0, 0.5, 0.5, 0.375], barn: [0.5, 0.375, 0.25, 0.25], label: [0.75, 0.375, 0.25, 0.25], number: [0.5, 0.625, 0.25, 0.25], tag: [0.75, 0.625, 0.25, 0.25] });
export const pictures = () => kept('pictures', () => tex(1024, 1024, (c, S) => {
    const cell = (name, paint) => { const [x, y, w, h] = CELL[name].map(v => v * S); c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); paint(w, h); c.restore(); }, r = stream(33);
    cell('stars', (w, h) => { box(c, 0, 0, w, h, '#16224c'); disc(c, w / 2, h / 2, 236, '#1f2f66'); c.strokeStyle = 'rgba(200,214,255,0.4)'; c.lineWidth = 2; for (const q of [236, 160, 84]) { c.beginPath(); c.arc(w / 2, h / 2, q, 0, TAU); c.stroke(); } for (let i = 0; i < 12; i++) line(c, [[w / 2, h / 2], [w / 2 + Math.cos(i * TAU / 12) * 236, h / 2 + Math.sin(i * TAU / 12) * 236]], 'rgba(200,214,255,0.22)', 1.4); for (let i = 0; i < 150; i++) disc(c, r(20, w - 20), r(20, h - 20), r(0.8, 2.4), '#eef2ff');
        for (const con of [[[120, 170], [168, 150], [214, 168], [258, 190], [262, 244], [330, 250], [340, 196], [258, 190]], [[300, 330], [338, 380], [384, 350], [420, 396], [452, 350]], [[110, 330], [160, 360], [150, 420], [96, 410], [110, 330]]]) { line(c, con, 'rgba(255,220,130,0.85)', 3); for (const [x, y] of con) { c.fillStyle = '#ffe9a8'; star(c, x, y, 9); } } text(c, 'NIEBO W LIPCU', w / 2, 34, 34, '#ffe9a8'); });
    cell('comic', (w, h) => { box(c, 0, 0, w, h, '#f2c23a'); box(c, 8, 8, w - 16, h - 16, '#27407e'); text(c, 'KOSMICI!', w / 2, 50, 46, '#ffe04a'); disc(c, w / 2, 210, 74, '#8fe04a', 84); for (const s of [-1, 1]) disc(c, w / 2 + s * 30, 200, 20, '#14141c', 28, s * 0.3); line(c, [[104, 256], [128, 266], [152, 256]], '#14141c', 5); text(c, 'nr 7', 214, 356, 26, '#fff'); });
    cell('letter', (w, h) => { box(c, 0, 0, w, h, '#fbf6e6'); for (let y = 40; y < h; y += 30) box(c, 14, y, w - 28, 1.6, '#b8cbe6'); ['Kochani', 'kosmici,', 'zapraszamy', 'na herbatę.', 'Mleko jest', 'w krowach.'].forEach((s, i) => text(c, s, w / 2, 52 + i * 48, 34, '#33448a')); });
    cell('rules', (w, h) => { box(c, 0, 0, w, h, '#a8743e'); for (let i = 0; i < 7; i++) line(c, [[0, 30 + i * 56], [w * 0.4, 24 + i * 56], [w, 34 + i * 56]], 'rgba(60,30,10,0.35)', 3); text(c, 'OBÓZ', w / 2, 100, 88, '#fff2d0'); text(c, 'OBSERWATORÓW', w / 2, 200, 56, '#fff2d0'); text(c, 'NIEBA', w / 2, 290, 88, '#ffd86a'); });
    cell('barn', (w, h) => { box(c, 0, 0, w, h, '#ffcf72'); fade(c, w / 2, h / 2, 130, '255,250,210', 0.8); for (let i = 0; i < 60; i++) line(c, [[r(0, w), h], [r(0, w), h - r(30, 90)]], 'rgba(160,100,30,0.6)', 4); disc(c, w / 2, h * 0.62, 40, '#6a4020', 34); for (const s of [-1, 1]) disc(c, w / 2 + s * 40, h * 0.5, 17, '#6a4020', 9, s * 0.5); });
    cell('label', (w, h) => { box(c, 0, 0, w, h, '#f6ecd0'); c.strokeStyle = '#a8432f'; c.lineWidth = 9; c.strokeRect(12, 12, w - 24, h - 24); text(c, 'KOMPOT', w / 2, 84, 46, '#a8432f'); disc(c, 104, 170, 30, '#c4283a'); disc(c, 154, 178, 26, '#c4283a'); line(c, [[104, 142], [128, 112], [154, 154]], '#4a6a34', 5); });
    cell('number', (w, h) => { disc(c, w / 2, h / 2, 124, '#2d4c8c'); disc(c, w / 2, h / 2, 108, '#f8f5ea'); text(c, '7', w / 2, h / 2 + 10, 170, '#2d4c8c', 'Georgia, serif'); });
    cell('tag', (w, h) => { box(c, 0, 0, w, h, '#f4e9c8'); text(c, '♪', w / 2, h / 2 + 8, 190, '#5a3a24', 'serif'); });
}));
