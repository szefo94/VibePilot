/**
 * Everything painted in the tree house (treehouseLook.js, treehouseClutter.js, treehouseThings.js). The pictures follow the graphics level: on medium
 * and low they are drawn smaller, for phones.
 *
 *   floorboards()                      a repeating picture of the floor
 *   walls()                            { map, light }: boards the children found, and where the evening shines between them; both repeat alike
 *   grit(), sprig()                    a grain for bark and clay; a twig of oak leaves with nothing round it
 *   panorama(), garden()               what lies outside: hills and village from the west round by the south to the east; the garden far below
 *   decals(list), pasted(list, …)      one mesh of flat pictures out of one sheet. pasted gives a placer on one turned piece:
 *                                      (name, w, h, dx, dy, dz, turn); a picture faces +z before it is turned; the names are CELLS below
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { canvasTexture, speckle, star, stream } from '../../world/roomKit.js';

const TAU = Math.PI * 2, SCALE = { high: 1, medium: 0.72 };
const tex = (w, h, paint, repeat) => { const k = SCALE[quality().name] ?? 0.5; return canvasTexture(Math.round(w * k), Math.round(h * k), c => { c.scale(k, k); paint(c, w, h); }, repeat); };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const HAND = '"Comic Sans MS", "Chalkboard SE", "Comic Neue", cursive';
const text = (c, s, x, y, size, color, align = 'center') => { c.font = `700 ${size}px ${HAND}`; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
const fade = (c, x, y, r, color, k) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${color},${k})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };

// --- Boards -----------------------------------------------------------------------------------------------------------------
/** Where the planks of a picture lie: [x, y, length, height, a number of its own]. It closes on itself at its edges, so that it repeats. */
function laid(w, h, rows, seed) {
    const r = stream(seed), cut = Array.from({ length: rows }, () => r(0.8, 1.25)), all = cut.reduce((a, b) => a + b), out = []; let y = 0;
    for (const share of cut) { const t = share / all * h, x0 = r(0, w * 0.4), len = r(w * 0.36, w * 0.6); out.push([x0, y, len, t, r()], [x0 + len, y, w - len, t, r()]); y += t; }
    return out;
}
function planks(c, w, h, list, { seed, hue, sat, light, spread, paints = [], gap = 3 }) {
    const r = stream(seed); box(c, 0, 0, w, h, '#120b07');
    for (const [x0, y0, len, t, own] of list) {
        const coat = own > 1 - paints.length * 0.055 ? paints[Math.floor(own * 97) % paints.length] : null, tone = r(-spread, spread), hu = hue + r(-6, 6), base = coat ?? `hsl(${hu}, ${sat + r(-6, 6)}%, ${light + tone}%)`;
        const grain = Array.from({ length: 26 }, () => [r(2, t - 2), r(-5, 5), r(0.5, 2.2), r(0.08, 0.32), r()]), knots = r() < 0.55 ? [[r(40, len - 40), t * r(0.3, 0.7), r(4, 9)]] : [], bald = Array.from({ length: coat ? 16 : 0 }, () => [r(0, len), r(0, t), r(8, 46), r(1.5, 6)]), bow = r(-1.4, 1.4);
        for (const x of [x0, x0 - w]) {
            c.save(); c.beginPath(); c.moveTo(x + 1.6, y0 + gap / 2); c.quadraticCurveTo(x + len / 2, y0 + gap / 2 + bow, x + len - 1.6, y0 + gap / 2); c.lineTo(x + len - 1.6, y0 + t - gap / 2); c.quadraticCurveTo(x + len / 2, y0 + t - gap / 2 + bow, x + 1.6, y0 + t - gap / 2); c.closePath(); c.clip();
            box(c, x, y0, len, t, base); for (const [bx, by, bl, bh] of bald) disc(c, x + bx, y0 + by, bl, `hsla(${hu}, ${sat}%, ${light}%, 0.5)`, bh);
            for (const [y, a, lw, k, dark] of grain) { c.strokeStyle = dark < 0.72 ? `hsla(${hu - 8}, ${sat + 8}%, ${light * 0.36}%, ${k})` : `hsla(${hu + 8}, ${sat + 6}%, ${light + 24}%, ${k * 0.8})`; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y0 + y); c.bezierCurveTo(x + len * 0.3, y0 + y + a, x + len * 0.7, y0 + y - a, x + len, y0 + y + a * 0.4); c.stroke(); }
            for (const [kx, ky, q] of knots) { for (let n = 5; n > 0; n--) { c.strokeStyle = `hsla(${hu - 8}, ${sat + 12}%, ${light * 0.34}%, ${0.55 - n * 0.08})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x + kx, y0 + ky, q + n * 5, q * 0.6 + n * 2.6, 0, 0, TAU); c.stroke(); } disc(c, x + kx, y0 + ky, q, `hsl(${hu - 8}, ${sat + 10}%, ${light * 0.3}%)`, q * 0.65); }
            box(c, x, y0 + gap / 2, len, 2.6, 'rgba(255,240,214,0.24)'); box(c, x, y0 + t - 8, len, 8, 'rgba(24,12,6,0.3)'); box(c, x + len - 5, y0, 5, t, 'rgba(24,12,6,0.3)');
            for (const nx of [12, len - 14]) for (const ny of [0.25, 0.75]) { disc(c, x + nx, y0 + t * ny + 5, 2.6, 'rgba(110,52,22,0.4)', 9); disc(c, x + nx, y0 + t * ny, 2.8, '#2a2523'); disc(c, x + nx - 0.8, y0 + t * ny - 0.8, 1, 'rgba(255,255,255,0.5)'); }
            c.restore();
        }
    }
}
export const floorboards = () => tex(1024, 1024, (c, w, h) => {
    planks(c, w, h, laid(w, h, 9, 23), { seed: 23, hue: 30, sat: 37, light: 60, spread: 6, gap: 4 }); const r = stream(41);
    for (let i = 0; i < 80; i++) { const x = r(20, w - 90), y = r(10, h - 30), l = r(14, 70); line(c, [[x, y], [x + l, y + r(-18, 18)]], `rgba(255,240,214,${r(0.06, 0.22)})`, r(0.7, 1.8)); }
    speckle(c, w, h, r, 500, ['rgba(255,240,210,0.1)', 'rgba(40,20,8,0.14)'], 1, 4);
}, [1, 1]);
export function walls() {
    const S = 1024, list = laid(S, S, 11, 29), r = stream(30), leaks = list.map(([x, y, len]) => [x + r(0, len * 0.4), y, len * r(0.3, 0.6), r(3, 7.5), r(0.55, 1)]);
    const map = tex(S, S, (c, w, h) => { planks(c, w, h, list, { seed: 29, hue: 33, sat: 42, light: 64, spread: 8, paints: ['#9ab5a4', '#c98d70', '#e2d6b8', '#9fb0ba'] }); speckle(c, w, h, stream(42), 400, ['rgba(255,240,210,0.08)', 'rgba(40,20,10,0.12)'], 1, 5); });
    const light = tex(512, 512, (c, w, h) => { box(c, 0, 0, w, h, '#000'); c.scale(0.5, 0.5); for (const [x0, y0, len, t, k] of leaks) for (const x of [x0, x0 - S]) for (const y of y0 < 8 ? [y0, y0 + S] : [y0]) { const g = c.createLinearGradient(x, 0, x + len, 0); g.addColorStop(0, 'rgba(255,214,140,0)'); g.addColorStop(0.3, `rgba(255,222,150,${k})`); g.addColorStop(0.8, `rgba(255,214,140,${k * 0.8})`); g.addColorStop(1, 'rgba(255,214,140,0)'); c.fillStyle = g; c.fillRect(x, y - t / 2, len, t); c.globalAlpha = 0.14; c.fillRect(x, y - t * 2.2, len, t * 4.4); c.globalAlpha = 1; } });
    for (const t of [map, light]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return { map, light };
}
/** Bark, clay, tin: nearly white and grainy, to be multiplied by the vertex colours. */
export const grit = () => canvasTexture(256, 256, (c, w, h) => { const r = stream(43); box(c, 0, 0, w, h, '#eee9e2'); speckle(c, w, h, r, 2600, ['rgba(60,46,40,0.07)', 'rgba(255,255,255,0.18)', 'rgba(90,70,60,0.05)'], 0.5, 2.4); for (let i = 0; i < 60; i++) { const x = r(0, w), y = r(0, h); line(c, [[x, y], [x + r(-5, 5), y + r(10, 30)]], 'rgba(60,44,34,0.16)', 1); } }, [1, 1]);

/** One oak leaf along +x from (0, 0), l long. */
function oak(c, l, color, vein) {
    const side = s => [[0.1, 0.03], [0.2, 0.15], [0.3, 0.1], [0.42, 0.25], [0.52, 0.15], [0.66, 0.29], [0.74, 0.16], [0.88, 0.17], [1, 0]].map(([a, b]) => [a * l, s * b * l]);
    c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); for (const s of [1, -1]) { const p = s > 0 ? side(1) : side(-1).reverse(); for (let i = 0; i < p.length; i++) { const q = p[i], n = p[i + 1] ?? (s > 0 ? [l, 0] : [0, 0]); c.quadraticCurveTo(q[0], q[1], (q[0] + n[0]) / 2, (q[1] + n[1]) / 2); } } c.closePath(); c.fill();
    line(c, [[-l * 0.12, 0], [l * 0.9, 0]], vein, l * 0.024); for (const [a, b] of [[0.2, 0.42], [0.4, 0.66], [0.6, 0.84]]) for (const s of [-1, 1]) line(c, [[a * l, 0], [b * l, s * 0.17 * l]], vein, l * 0.013);
}
export const sprig = () => { const t = tex(512, 512, (c, w, h) => {
    const r = stream(3); c.clearRect(0, 0, w, h); line(c, [[256, 508], [250, 400], [262, 280], [252, 150]], '#6d5438', 9);
    for (const [y, a, l] of [[430, -0.5, 170], [418, Math.PI + 0.45, 172], [330, -0.75, 184], [312, Math.PI + 0.7, 180], [225, -1, 168], [215, Math.PI + 1, 166], [160, -1.62, 152]]) { c.save(); c.translate(256, y); c.rotate(a); const v = r(0, 1); oak(c, l, `hsl(${76 + v * 14}, ${38 - v * 8}%, ${36 + v * 12}%)`, 'rgba(214,226,150,0.6)'); c.restore(); }
}); t.generateMipmaps = true; return t; };

// --- Outside ----------------------------------------------------------------------------------------------------------------
/** From the left: west (the sun), south (the village), east (the first stars). The horizon is at 0.41 of its height. */
export const panorama = () => tex(1792, 448, (c, W, HH) => {
    const w = 2048, h = 512, r = stream(61), H = h * 0.41, SUN = w * 0.185, mixed = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), rgb = v => `rgb(${v.join()})`; c.scale(W / w, HH / h);
    for (let x = 0; x < w; x += 8) { const t = Math.min(1, Math.max(0, (x / w - 0.2) / 0.7)), g = c.createLinearGradient(0, 0, 0, H + 20); g.addColorStop(0, rgb(mixed([104, 162, 200], [54, 78, 132], t))); g.addColorStop(0.55, rgb(mixed([246, 206, 142], [150, 134, 172], t))); g.addColorStop(1, rgb(mixed([255, 176, 96], [232, 168, 150], t))); c.fillStyle = g; c.fillRect(x, 0, 8.5, h); }
    fade(c, SUN, H - 44, 330, '255,226,150', 0.75); fade(c, SUN, H - 44, 90, '255,250,220', 1); disc(c, SUN, H - 44, 25, '#fffbe6');
    for (let i = 0; i < 46; i++) { const x = r(0, w), y = r(16, H - 40), l = r(50, 190), warm = 1 - Math.min(1, Math.abs(x - SUN) / 1100); for (let k = 0; k < 7; k++) disc(c, x + r(-l, l) * 0.7, y + r(-5, 5), l * r(0.2, 0.44), `rgba(${rgb(mixed([214, 160, 178], [255, 214, 150], warm)).slice(4, -1)},0.2)`, r(3, 9)); }
    for (let i = 0; i < 60; i++) disc(c, r(w * 0.72, w), r(4, H * 0.55), r(0.7, 1.7), 'rgba(255,250,230,0.8)'); disc(c, w * 0.86, 62, 17, '#f7efd2'); disc(c, w * 0.86 + 8, 57, 15, '#6c749c'); // the moon rises early
    // Hills, one behind the other, each with its woods; fields between them
    [['#a9a89a', 14, 22], ['#8a9a7c', 32, 26], ['#6f8a58', 62, 24]].forEach(([color, down, tall], k) => { const top = x => H + down - tall * (Math.sin(x * 0.0061 * (k + 1) + k * 2) * 0.5 + Math.sin(x * 0.0123 + k * 5) * 0.4 + 0.5); c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, top(x)); c.lineTo(w, h); c.fill(); for (let i = 0; i < 200; i++) { const x = (Math.sin(i * 1.7) * 0.5 + 0.5) * w * 0.4 + (i % 5) * w * 0.17 + r(-40, 40), q = r(4, 9) * (k + 1) * 0.6; disc(c, x, top(x) - q * 0.3, q, ['#97998a', '#74875f', '#52703f'][k], q * 1.1); } });
    for (let i = 0; i < 26; i++) { const x = r(0, w), y = H + r(56, 96), l = r(60, 170); poly(c, [[x, y], [x + l, y - r(4, 12)], [x + l * 1.2, y + 14], [x - l * 0.1, y + 18]], ['#c9b25e', '#93a652', '#b98d4a', '#7f9a4a'][i % 4]); }
    const house = (x, y, s, wall, roof, lit) => { box(c, x - 13 * s, y - 13 * s, 26 * s, 13 * s, wall); poly(c, [[x - 16 * s, y - 13 * s], [x - 7 * s, y - 25 * s], [x + 8 * s, y - 25 * s], [x + 16 * s, y - 13 * s]], roof); box(c, x + 5 * s, y - 29 * s, 3.4 * s, 7 * s, '#8a4a38'); for (const q of [-8, 0, 8]) box(c, x + q * s - 2 * s, y - 9.6 * s, 4 * s, 5 * s, lit ? '#ffe28c' : '#5a6a74'); };
    for (let i = 0; i < 15; i++) house(w * 0.36 + i * 38 + r(-12, 12), H + 62 + r(-12, 16), r(0.8, 1.3), ['#efe2c6', '#e2c8a0', '#f0ead8'][i % 3], ['#a8452f', '#8a3a2a', '#6a4a3e'][i % 3], i % 3 !== 1);
    box(c, w * 0.505, H - 2, 17, 56, '#efe4ca'); poly(c, [[w * 0.505 - 4, H - 2], [w * 0.505 + 8.5, H - 48], [w * 0.505 + 21, H - 2]], '#6d4a44'); disc(c, w * 0.505 + 8.5, H + 14, 4.6, '#3a2c28'); // the church
    house(w * 0.415, H + 128, 3.1, '#f1e3c4', '#b04a32', true); house(w * 0.8, H + 104, 2, '#e8d2a8', '#7a4a3a', true);
    for (let i = 0; i < 420; i++) { const x = r(0, w), y = H + 92 + r(0, 1) ** 1.5 * 210, q = (y - H) * r(0.1, 0.2); for (const [d, v] of [[0, 20], [-0.25, 29]]) disc(c, x + d * q, y + d * q, q * (1 + d), `hsl(${r(76, 104)}, ${r(30, 44)}%, ${v + r(0, 9)}%)`); }
    const g = c.createLinearGradient(0, H - 10, 0, H + 110); g.addColorStop(0, 'rgba(255,206,150,0.42)'); g.addColorStop(1, 'rgba(255,206,150,0)'); c.fillStyle = g; c.fillRect(0, H - 10, w, 120); // evening haze
});
export const GRASS = '#5d7a3a';
/** From above: the lawn under the tree, a bicycle, a pail, daisies. It fades into GRASS at its edge. */
export const garden = () => tex(512, 512, (c, w, h) => {
    const r = stream(4); box(c, 0, 0, w, h, GRASS); for (let i = 0; i < 26; i++) fade(c, r(0, w), r(0, h), r(40, 110), i % 2 ? '150,170,80' : '40,62,30', 0.3); for (let i = 0; i < 5200; i++) { const x = r(0, w), y = r(0, h), a = r(0, TAU); line(c, [[x, y], [x + Math.cos(a) * 6, y + Math.sin(a) * 6]], `hsla(${r(72, 100)}, 42%, ${r(26, 52)}%, 0.6)`, 1.1); }
    line(c, [[20, 420], [150, 330], [250, 250], [330, 160], [500, 110]], 'rgba(184,150,100,0.55)', 34); for (let i = 0; i < 90; i++) { const x = r(10, w - 10), y = r(10, h - 10); disc(c, x, y, 2.7, '#fbf8ea'); disc(c, x, y, 1.1, '#f0c030'); }
    for (const x of [300, 372]) { c.strokeStyle = '#22242a'; c.lineWidth = 4; c.beginPath(); c.ellipse(x, 300, 24, 21, 0, 0, TAU); c.stroke(); } line(c, [[300, 300], [322, 262], [358, 264], [336, 300], [300, 300]], '#cf4334', 5); line(c, [[336, 300], [322, 262]], '#cf4334', 5); line(c, [[372, 300], [354, 252], [366, 246]], '#cf4334', 5); line(c, [[312, 258], [330, 257]], '#3a2a20', 7); // the bicycle
    disc(c, 196, 216, 17, '#3d74b4'); disc(c, 196, 216, 12, '#a8cbe0'); disc(c, 226, 330, 13, '#f0f0ea'); poly(c, [[213, 330], [226, 317], [230, 330]], '#cf4334'); fade(c, 256, 256, 90, '20,34,14', 0.4);
    const g = c.createRadialGradient(256, 256, 150, 256, 256, 256); g.addColorStop(0, 'rgba(93,122,58,0)'); g.addColorStop(1, GRASS); c.fillStyle = g; c.fillRect(0, 0, w, h);
});

// --- Pictures ---------------------------------------------------------------------------------------------------------------
const SIZE = 1024;
/** [x, y, w, h] on the sheet. */
const CELLS = {
    treasures: [0, 0, 512, 192], map: [512, 0, 384, 288], comic0: [896, 0, 128, 176], comic1: [896, 176, 128, 176], rules: [0, 192, 240, 320], height: [240, 192, 80, 320], stars: [320, 192, 192, 256],
    house: [512, 288, 160, 120], jet: [672, 288, 160, 120], thief: [512, 408, 160, 120], cat: [672, 408, 160, 120], target: [832, 352, 192, 192], keepout: [0, 512, 400, 96], owl: [400, 528, 112, 144],
    photo0: [512, 528, 80, 96], photo1: [592, 528, 80, 96], photo2: [672, 528, 80, 96], jam: [752, 544, 112, 64], ace: [864, 544, 56, 80], king: [920, 544, 56, 80], seven: [752, 608, 56, 80],
    heart: [0, 608, 160, 160], chalk: [160, 608, 240, 240], leaf0: [400, 672, 96, 96], leaf1: [496, 672, 96, 96], page: [592, 624, 160, 112], ticket: [808, 624, 120, 56], sail: [400, 768, 128, 128], spill: [528, 768, 160, 128],
};
const paper = (c, w, h, color = '#f6f0de') => { box(c, 0, 0, w, h, color); for (let y = 12; y < h; y += 12) box(c, 0, y, w, 1, 'rgba(90,130,180,0.28)'); };
const crayon = (c, pts, color, w = 5) => { const r = stream(pts.length * 7 + w); for (let i = 0; i < 3; i++) line(c, pts.map(([x, y]) => [x + r(-1.6, 1.6), y + r(-1.6, 1.6)]), color, w * 0.55); };
const scribble = (c, x, y, w, h, color) => crayon(c, Array.from({ length: Math.round(w / 4) }, (_, i) => [x + i * 4, y + (i % 2 ? h : 0)]), color, 5);
const comic = (bg, title, paint) => (c, w, h) => { box(c, 0, 0, w, h, bg); for (let y = 0; y < h; y += 9) for (let x = 0; x < w; x += 9) disc(c, x + (y % 18 ? 4.5 : 0), y, 1.8, 'rgba(255,255,255,0.22)'); paint(c, w, h); box(c, 0, 0, w, 36, '#f7e04a'); text(c, title, w / 2, 26, 18, '#c22a20'); c.strokeStyle = '#1c1a1a'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4); };
const photo = (sky, paint) => (c, w, h) => { box(c, 0, 0, w, h, '#fbf8f0'); c.save(); c.beginPath(); c.rect(6, 6, w - 12, h - 26); c.clip(); box(c, 0, 0, w, h, sky); box(c, 0, 54, w, 50, '#7c9a50'); paint(c, w, h); c.restore(); };
const child = (c, x, y, s, hair, shirt) => { box(c, x - 6 * s, y, 12 * s, 17 * s, shirt); disc(c, x, y - 6 * s, 7 * s, '#f0c49c'); disc(c, x, y - 9.4 * s, 7 * s, hair, 4.6 * s); for (const q of [-1, 1]) disc(c, x + q * 2.6 * s, y - 5 * s, 1 * s, '#2a2020'); };
const card = (mark, color, sign) => (c, w, h) => { box(c, 0, 0, w, h, '#fbf7ec'); c.strokeStyle = '#8a8478'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); text(c, mark, 13, 22, 18, color); text(c, sign, w / 2, h / 2 + 18, 34, color); };
const PAINT = {
    treasures(c, w, h) { box(c, 0, 0, w, h, '#efe3c6'); for (let i = 1; i < 3; i++) box(c, 0, i * 64, w, 3, 'rgba(70,40,20,0.5)'); const r = stream(6); for (let i = 0; i < 50; i++) { const y = r(0, h); line(c, [[0, y], [w, y + r(-6, 6)]], 'rgba(120,84,44,0.14)', 1.4); } c.lineCap = 'round'; c.strokeStyle = 'rgba(60,50,46,0.85)'; c.lineWidth = 4; c.setLineDash([9, 7]); c.strokeRect(38, 92, 96, 34); c.strokeRect(134, 84, 26, 50); c.beginPath(); c.moveTo(256, 160); c.lineTo(256, 112); c.lineTo(228, 66); c.moveTo(256, 112); c.lineTo(284, 66); c.stroke(); c.beginPath(); c.arc(426, 110, 38, 0, TAU); c.moveTo(409, 74); c.arc(396, 72, 13, 0, TAU); c.moveTo(471, 72); c.arc(458, 72, 13, 0, TAU); c.stroke(); c.setLineDash([]); ['#cf4334', '#2f8a86', '#d58a20', '#3d74b4'].forEach((k, i) => { c.save(); c.beginPath(); c.rect(i * w / 4, 0, w / 4, 56); c.clip(); text(c, 'NASZE SKARBY', w / 2, 44, 40, k); c.restore(); }); c.fillStyle = '#e0b030'; for (const x of [66, 446]) star(c, x, 32, 15); },
    map(c, w, h) { box(c, 0, 0, w, h, '#ead7a8'); const r = stream(8); speckle(c, w, h, r, 300, ['rgba(140,100,50,0.12)'], 2, 9); for (const x of [128, 256]) box(c, x, 0, 2, h, 'rgba(100,60,20,0.25)'); box(c, 0, 144, w, 2, 'rgba(100,60,20,0.25)'); c.strokeStyle = '#7a4a2a'; c.lineWidth = 4; c.strokeRect(12, 12, w - 24, h - 24); for (const [x, y] of [[62, 76], [96, 56], [300, 84], [334, 104], [330, 200], [52, 118]]) { box(c, x - 3, y, 6, 20, '#7a4a2a'); disc(c, x, y - 4, 19, '#5d8a48'); disc(c, x - 5, y - 9, 11, '#7eab5e'); } disc(c, 90, 212, 48, '#4f8ba8', 26); disc(c, 90, 210, 42, '#7fb8d0', 21); box(c, 192, 62, 50, 32, '#d8b070'); poly(c, [[184, 64], [217, 36], [250, 64]], '#b5533c'); box(c, 210, 74, 13, 20, '#5a3a24'); c.strokeStyle = '#cf4334'; c.setLineDash([11, 9]); c.lineWidth = 5; c.beginPath(); c.moveTo(112, 100); c.bezierCurveTo(170, 180, 220, 120, 262, 210); c.stroke(); c.setLineDash([]); line(c, [[256, 206], [284, 234]], '#cf4334', 8); line(c, [[284, 206], [256, 234]], '#cf4334', 8); text(c, 'OGRÓD', 306, 44, 22, '#7a4a2a'); text(c, 'staw', 90, 218, 18, '#1f4a60'); text(c, 'tu skarb!', 330, 254, 17, '#a8332a'); line(c, [[160, 250], [160, 216], [153, 226], [160, 216], [167, 226]], '#7a4a2a', 3); text(c, 'N', 160, 210, 17, '#7a4a2a'); },
    comic0: comic('#2f6fb0', 'SOWA-MAN', (c, w, h) => { fade(c, w / 2, 110, 70, '255,240,160', 0.9); poly(c, [[64, 70], [118, 160], [10, 160]], '#c8322a'); disc(c, 64, 116, 22, '#7a5232', 32); disc(c, 64, 76, 21, '#7a5232', 19); for (const s of [-1, 1]) { poly(c, [[64 + s * 6, 64], [64 + s * 21, 48], [64 + s * 20, 74]], '#7a5232'); disc(c, 64 + s * 8, 76, 8, '#fff'); disc(c, 64 + s * 7, 76, 3.6, '#1c1410'); } poly(c, [[60, 83], [68, 83], [64, 91]], '#f0a030'); c.fillStyle = '#f7e04a'; star(c, 64, 118, 14); }),
    comic1: comic('#c8542a', 'KOSMOS', (c, w, h) => { poly(c, [[64, 48], [80, 82], [80, 132], [48, 132], [48, 82]], '#f0ead8'); poly(c, [[64, 48], [77, 76], [51, 76]], '#c8322a'); for (const s of [-1, 1]) poly(c, [[64 + s * 16, 110], [64 + s * 34, 142], [64 + s * 16, 134]], '#c8322a'); disc(c, 64, 96, 9, '#5aa0d0'); poly(c, [[54, 134], [74, 134], [64, 170]], '#f7c93a'); disc(c, 104, 62, 13, '#e8c08a'); line(c, [[84, 68], [124, 56]], '#f7e8c0', 4); }),
    rules(c, w, h) { paper(c, w, h, '#f7efd8'); text(c, 'REGULAMIN KLUBU', w / 2, 36, 22, '#cf4334'); crayon(c, [[18, 46], [220, 44]], '#cf4334', 4); [['1. Hasło: SOWA', '#2a3a6a'], ['2. Drabinę wciągamy', '#2a3a6a'], ['    na noc!', '#2a3a6a'], ['3. Dzwonek = alarm', '#2a3a6a'], ['4. Ciasto dzielimy', '#2a3a6a'], ['    na trzy.', '#2a3a6a'], ['5. SROKI NIE', '#a8332a'], ['    WPUSZCZAMY!', '#a8332a']].forEach(([s, k], i) => text(c, s, 14, 78 + i * 25, 19, k, 'left')); text(c, 'Ola  Kuba  Zosia', w / 2, 298, 20, '#2f8a56'); },
    height(c, w, h) { box(c, 0, 0, w, h, '#e6c58c'); for (let i = 0; i < 31; i++) box(c, 0, h - 8 - i * 10, i % 5 ? 13 : 28, 2, '#4a3018'); [[232, '#cf4334', 'Zosia'], [170, '#3d74b4', 'Kuba'], [112, '#2f8a56', 'Ola']].forEach(([y, k, s]) => { line(c, [[24, y], [74, y - 2]], k, 4); text(c, s, 51, y - 7, 16, k); }); },
    stars(c, w, h) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#14204a'); g.addColorStop(1, '#3a3470'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = stream(15); for (let i = 0; i < 90; i++) disc(c, r(6, w - 6), r(6, h - 40), r(0.6, 1.6), '#fff7d8'); const dip = [[28, 60], [62, 48], [90, 66], [116, 82], [124, 122], [166, 118], [162, 74]]; line(c, [...dip, dip[3]], 'rgba(255,240,180,0.6)', 2); c.fillStyle = '#ffe28a'; for (const [x, y] of dip) star(c, x, y, 8); line(c, [[40, 200], [66, 168], [92, 196], [124, 160], [150, 188]], 'rgba(255,240,180,0.6)', 2); for (const [x, y] of [[40, 200], [66, 168], [92, 196], [124, 160], [150, 188]]) star(c, x, y, 7); text(c, 'WIELKI WÓZ', w / 2, 30, 20, '#ffe28a'); text(c, 'Kasjopeja', w / 2, 236, 19, '#ffe28a'); },
    house(c, w, h) { paper(c, w, h); disc(c, 134, 22, 13, '#f2c22e'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; line(c, [[134 + Math.cos(a) * 16, 22 + Math.sin(a) * 16], [134 + Math.cos(a) * 23, 22 + Math.sin(a) * 23]], '#f2a02e', 3); } scribble(c, 4, 98, 152, 12, '#5a9a40'); crayon(c, [[48, 98], [48, 58], [96, 58], [96, 98], [48, 98]], '#a8332a'); crayon(c, [[42, 58], [72, 30], [102, 58]], '#6a4a2a', 6); scribble(c, 66, 76, 14, 20, '#6a4a2a'); crayon(c, [[124, 98], [124, 66]], '#6a4a2a', 9); scribble(c, 108, 46, 34, 26, '#3f8a3a'); },
    jet(c, w, h) { paper(c, w, h, '#eaf2f6'); poly(c, [[28, 62], [116, 52], [142, 60], [118, 70], [30, 74]], '#8a98a8'); poly(c, [[70, 62], [48, 26], [66, 26], [100, 58]], '#6a7888'); poly(c, [[72, 68], [52, 102], [70, 102], [102, 66]], '#6a7888'); poly(c, [[30, 62], [18, 38], [32, 38], [46, 60]], '#cf4334'); disc(c, 112, 57, 11, '#8fd0ec', 5); for (let i = 0; i < 3; i++) crayon(c, [[24 - i * 6, 62 + i * 5], [4, 62 + i * 5]], ['#f2a02e', '#cf4334', '#f2c22e'][i], 5); text(c, 'ziuuum!', 112, 104, 18, '#cf4334'); },
    thief(c, w, h) { paper(c, w, h); disc(c, 74, 62, 29, '#22242e', 20); disc(c, 72, 70, 20, '#fff', 11); disc(c, 104, 44, 14, '#22242e'); poly(c, [[114, 38], [138, 46], [114, 51]], '#d9a02a'); disc(c, 107, 41, 3.4, '#fff'); poly(c, [[48, 58], [6, 40], [10, 58], [46, 70]], '#2a4a8a'); for (const x of [68, 82]) line(c, [[x, 80], [x, 96]], '#d9a02a', 3); for (const d of [0, 2]) { line(c, [[20 + d, 12], [140, 106 + d]], '#d8261c', 6); line(c, [[140 + d, 12], [20, 106 + d]], '#d8261c', 6); } text(c, 'ZŁODZIEJKA', w / 2, 114, 16, '#a8332a'); },
    cat(c, w, h) { paper(c, w, h, '#fbf0e0'); disc(c, 80, 78, 34, '#e08a3a', 28); disc(c, 80, 44, 23, '#e08a3a', 20); for (const s of [-1, 1]) { poly(c, [[80 + s * 8, 28], [80 + s * 21, 10], [80 + s * 22, 36]], '#e08a3a'); disc(c, 80 + s * 8, 42, 4, '#2f8a46', 5); for (const q of [-3, 3]) line(c, [[80 + s * 8, 51], [80 + s * 34, 50 + q * 2]], '#4a3020', 2); } for (let i = 0; i < 4; i++) line(c, [[54 + i * 17, 64], [50 + i * 19, 92]], '#a8562a', 4); text(c, 'MRUCZEK', 80, 116, 15, '#3d74b4'); },
    target(c, w) { ['#f4ead2', '#3d74b4', '#f4ead2', '#cf4334', '#f2c22e'].forEach((k, i) => disc(c, w / 2, w / 2, w / 2 - 2 - i * 19, k)); for (const [x, y] of [[70, 60], [122, 90], [96, 104], [60, 128], [136, 144]]) { disc(c, x, y, 5, 'rgba(60,40,30,0.75)'); disc(c, x - 1, y - 1, 2.4, '#1c1410'); } },
    keepout(c, w, h) { box(c, 0, 0, w, h, '#b98d5a'); for (let i = 0; i < 20; i++) line(c, [[0, i * 5], [w, i * 5 + 3]], 'rgba(90,56,26,0.28)', 1.4); box(c, 0, h / 2 - 1, w, 3, 'rgba(50,28,12,0.6)'); text(c, 'DOROSŁYM', w / 2, 38, 34, '#f7f1e0'); text(c, 'WSTĘP WZBRONIONY', w / 2, 82, 30, '#f7f1e0'); },
    owl(c, w, h) { disc(c, w / 2, h / 2, w / 2 - 1, '#2f5f4a', h / 2 - 1); disc(c, w / 2, h / 2, w / 2 - 7, '#e8c25a', h / 2 - 7); disc(c, w / 2, 76, 30, '#8a5a34', 38); disc(c, w / 2, 86, 18, '#d9b27a', 24); for (const s of [-1, 1]) { poly(c, [[w / 2 + s * 8, 42], [w / 2 + s * 29, 28], [w / 2 + s * 27, 56]], '#8a5a34'); disc(c, w / 2 + s * 12, 58, 11, '#fff'); disc(c, w / 2 + s * 11, 59, 5, '#1c1410'); } poly(c, [[w / 2 - 5, 66], [w / 2 + 5, 66], [w / 2, 77]], '#e08a2a'); text(c, 'KLUB', w / 2, 24, 13, '#2f5f4a'); },
    photo0: photo('#8fc4e0', c => { child(c, 24, 46, 1, '#6a3a1c', '#cf4334'); child(c, 41, 42, 1.15, '#e0b050', '#3d74b4'); child(c, 58, 50, 0.85, '#2a2020', '#e8b030'); }),
    photo1: photo('#f0c890', (c, w) => { box(c, w / 2 - 5, 30, 10, 46, '#6a4a30'); disc(c, w / 2, 24, 27, '#4a7a3a', 17); box(c, w / 2 - 17, 28, 34, 19, '#b98a55'); poly(c, [[w / 2 - 21, 29], [w / 2, 16], [w / 2 + 21, 29]], '#8a4a34'); }),
    photo2: photo('#a8d4e8', c => { disc(c, 42, 54, 20, '#e08a3a', 14); disc(c, 26, 42, 11, '#e08a3a'); for (const s of [-1, 1]) { poly(c, [[26 + s * 3, 34], [26 + s * 10, 26], [26 + s * 10, 38]], '#e08a3a'); disc(c, 26 + s * 4, 41, 1.8, '#1c2a1c'); } }),
    jam(c, w, h) { box(c, 0, 0, w, h, '#fbf5e4'); c.strokeStyle = '#cf4334'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10); text(c, 'malinowy', w / 2, 32, 19, '#b3203a'); text(c, 'od babci', w / 2, 52, 16, '#4a3a2a'); },
    ace: card('A', '#c22a20', '♥'), king: card('K', '#22242a', '♠'), seven: card('7', '#c22a20', '♦'),
    heart(c, w) { c.lineJoin = 'round'; for (const [d, k] of [[2.4, '#d9b27a'], [0, '#3a2414']]) { c.strokeStyle = k; c.lineWidth = 9; c.beginPath(); c.moveTo(w / 2 + d, 146 + d); c.bezierCurveTo(-24 + d, 74, 34 + d, -4, w / 2 + d, 48 + d); c.bezierCurveTo(126 + d, -4, 184 + d, 74, w / 2 + d, 146 + d); c.stroke(); text(c, 'O+K', w / 2 + d, 92 + d, 40, k); } },
    chalk(c, w) { const k = 'rgba(250,248,240,0.9)', m = w / 2; c.strokeStyle = k; c.lineWidth = 6; c.beginPath(); c.arc(m, m, 108, 0, TAU); c.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? 60 : 98; poly(c, [[m + Math.cos(a) * q, m + Math.sin(a) * q], [m + Math.cos(a + 0.4) * 24, m + Math.sin(a + 0.4) * 24], [m, m], [m + Math.cos(a - 0.4) * 24, m + Math.sin(a - 0.4) * 24]], i % 2 ? 'rgba(244,170,190,0.9)' : k); } text(c, 'N', m, 34, 26, '#f6d85a'); },
    leaf0(c) { c.translate(10, 52); oak(c, 78, '#c98a34', 'rgba(110,60,20,0.7)'); }, leaf1(c) { c.translate(10, 46); oak(c, 78, '#8a9a3c', 'rgba(70,80,20,0.7)'); },
    page(c, w, h) { box(c, 0, 0, w, h, '#f7f2e4'); box(c, w / 2 - 1, 0, 2, h, 'rgba(60,40,30,0.4)'); [['#8fc4e0', 6, 6], ['#f2b03a', 6, 60], ['#e07a5a', 86, 6], ['#8ac07a', 86, 60]].forEach(([k, x, y], i) => { box(c, x, y, 68, 47, k); child(c, x + 22 + i * 7, y + 24, 1, '#3a2a20', '#cf4334'); disc(c, x + 50, y + 12, 13, '#fff', 8); }); },
    ticket(c, w, h) { box(c, 0, 0, w, h, '#f0c04a'); c.setLineDash([5, 4]); line(c, [[90, 0], [90, h]], '#8a5a20', 2); c.setLineDash([]); text(c, 'KINO', 46, 28, 24, '#8a3020'); text(c, 'rząd 3', 46, 47, 14, '#5a3a20'); },
    sail(c, w, h) { box(c, 0, 0, w, h, '#f4ecd6'); disc(c, w / 2, 52, 24, '#22242a', 21); box(c, w / 2 - 13, 64, 26, 15, '#22242a'); for (const s of [-1, 1]) { disc(c, w / 2 + s * 9, 52, 6.4, '#f4ecd6'); line(c, [[w / 2 - s * 36, 84], [w / 2 + s * 36, 108]], '#22242a', 8); } },
    spill(c) { const r = stream(9); for (let i = 0; i < 9; i++) disc(c, 60 + r(-34, 50), 64 + r(-30, 30), r(8, 24), 'rgba(47,138,134,1)', r(6, 18)); for (let i = 0; i < 9; i++) disc(c, r(10, 150), r(10, 118), r(2, 5), 'rgba(47,138,134,1)'); },
};
export function pasted(list, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) {
    const turn = t => new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')), one = new THREE.Vector3(1, 1, 1), frame = new THREE.Matrix4().compose(new THREE.Vector3(x, groundLevel + y, z), turn({ rx, ry, rz }), one);
    return (name, w, h, dx = 0, dy = 0, dz = 0, t = {}) => list.push({ name, w, h, m: new THREE.Matrix4().compose(new THREE.Vector3(dx, dy, dz), turn(t), one).premultiply(frame) });
}
export function decals(list) {
    const map = tex(SIZE, SIZE, c => { for (const [name, paint] of Object.entries(PAINT)) { const [x, y, w, h] = CELLS[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); paint(c, w, h); c.restore(); } });
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const { name, w, h, m } of list) {
        const [sx, sy, sw, sh] = CELLS[name]; n.set(0, 0, 1).transformDirection(m);
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push((sx + 1.5 + a * (sw - 3)) / SIZE, 1 - (sy + 1.5 + (1 - b) * (sh - 3)) / SIZE); }
    }
    const geo = new THREE.BufferGeometry(); for (const [k, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); mesh.receiveShadow = true; return mesh;
}
