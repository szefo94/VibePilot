/**
 * Everything painted in the bathroom (bathroomShell.js, bathroomLook.js). Small pictures that repeat, so that they are sharp for a fly-sized
 * plane and light for a phone: all of them together take about 9 MB of graphics memory.
 *
 *   floorTiles(), wallTiles(), glazeNormals(), frieze(), wallpaper(), garden(), bathMat(), sunPatch()   a texture each
 *   labels()          one sheet of flat pictures (the crest's ground is clear); CELLS names them: [x, y, w, h] on 1024 × 512
 */
import { canvasTexture, mix, speckle, star, stream } from '../../world/roomKit.js';

const TAU = Math.PI * 2;
/** The colours as painted: this renderer writes them out as they are (core/scene.js). */
const paint = (w, h, fn, repeat) => { const t = canvasTexture(w, h, fn, repeat); t.colorSpace = THREE.NoColorSpace; return t; };
const line = (c, pts, color, w = 4) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const disc = (c, x, y, r, color, ry = r, a = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const at = (c, x, y, a, s, fn) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); fn(); c.restore(); };
const fade = (c, w, h, stops) => { const g = c.createLinearGradient(0, 0, 0, h); for (const [k, color] of stops) g.addColorStop(k, color); c.fillStyle = g; c.fillRect(0, 0, w, h); };

// --- Tiles ---
/** Two by two cement tiles, sea green and cream: a star in every other one, quarter rings that close to circles where four meet. */
export const floorTiles = () => paint(512, 512, (c, w) => {
    const r = stream(61), t = w / 2, CREAM = '#e9e4d2', SEA = '#7fb5b0', DEEP = '#5d9fa0', CORAL = '#dba08a';
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        c.save(); c.translate(i * t, j * t); c.beginPath(); c.rect(0, 0, t, t); c.clip();
        const odd = (i + j) % 2; box(c, 0, 0, t, t, odd ? SEA : CREAM);
        for (const x of [0, t]) for (const y of [0, t]) { disc(c, x, y, 88, odd ? '#5d9fa0' : '#a9cdc4'); disc(c, x, y, 76, CREAM); disc(c, x, y, 34, odd ? '#dba08a' : '#8fbdb8'); disc(c, x, y, 18, CREAM); }
        if (odd) { at(c, t / 2, t / 2, 0, 1, () => { for (let k = 0; k < 8; k++) { c.rotate(TAU / 8); poly(c, [[0, -14], [13, -34], [0, -72], [-13, -34]], k % 2 ? CREAM : '#a9d3cb'); } disc(c, 0, 0, 15, CORAL); disc(c, 0, 0, 6, CREAM); }); }
        else { at(c, t / 2, t / 2, TAU / 8, 1, () => { c.strokeStyle = DEEP; c.lineWidth = 7; c.strokeRect(-38, -38, 76, 76); box(c, -24, -24, 48, 48, SEA); disc(c, 0, 0, 12, CREAM); }); }
        for (let k = 0; k < 30; k++) disc(c, r(0, t), r(0, t), r(8, 34), k % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(20,50,60,0.04)'); // feet have been here
        speckle(c, t, t, r, 420, ['rgba(255,255,255,0.22)', 'rgba(20,50,60,0.16)'], 0.5, 1.5);
        c.restore();
    }
    for (const k of [0, t, w]) { box(c, k - 3, 0, 6, w, '#a9b1aa'); box(c, 0, k - 3, w, 6, '#a9b1aa'); box(c, k + 3, 0, 1.5, w, 'rgba(255,255,255,0.35)'); box(c, 0, k + 3, w, 1.5, 'rgba(255,255,255,0.35)'); }
}, [1, 1]);

/** Four by four hand-made tiles: pale, since each one gets its own tint on the wall. */
export const wallTiles = () => paint(512, 512, (c, w) => {
    const r = stream(62), n = 4, t = w / n; box(c, 0, 0, w, w, '#dfe5dc');
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        c.save(); c.translate(i * t, j * t); c.beginPath(); c.roundRect(3.5, 3.5, t - 7, t - 7, 5); c.clip();
        const g = c.createRadialGradient(t * r(0.3, 0.7), t * r(0.3, 0.7), 6, t / 2, t / 2, t * 0.8); g.addColorStop(0, '#a5d9cf'); g.addColorStop(0.7, '#8fccc3'); g.addColorStop(1, '#6fb3ae'); c.fillStyle = g; c.fillRect(0, 0, t, t);
        for (let k = 0; k < 7; k++) disc(c, r(0, t), r(0, t), r(10, 34), k % 2 ? 'rgba(220,250,240,0.13)' : 'rgba(30,110,115,0.08)', r(6, 22), r(0, 3)); // where the glaze ran thick
        for (let k = 0; k < 3; k++) { let x = r(0, t), y = r(0, t), a = r(0, TAU); const p = [[x, y]]; for (let q = 0; q < 5; q++) { a += r(-0.8, 0.8); p.push([x += Math.cos(a) * 13, y += Math.sin(a) * 13]); } line(c, p, 'rgba(40,100,105,0.14)', 0.8); }
        c.restore();
    }
}, [1, 1]);
/** The relief of those tiles: round edges, and faces that are never quite flat, so that light breaks a little differently on each. */
export const glazeNormals = () => paint(256, 256, (c, w) => {
    const r = stream(63), n = 4, t = w / n, img = c.createImageData(w, w), lean = Array.from({ length: n * n }, () => [r(-0.05, 0.05), r(-0.05, 0.05), r(0, TAU)]);
    const edge = d => (d < 1.6 ? 0 : d < 7 ? 0.75 * (1 - (d - 1.6) / 5.4) : 0);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        const u = x % t + 0.5, v = y % t + 0.5, [lx, ly, a] = lean[Math.floor(y / t) * n + Math.floor(x / t)], o = (y * w + x) * 4;
        const nx = lx - edge(u) + edge(t - u) + 0.035 * Math.sin(v * 0.13 + a), ny = ly + edge(v) - edge(t - v) + 0.035 * Math.sin(u * 0.15 + a), l = Math.hypot(nx, ny, 1);
        img.data[o] = 127.5 + 127.5 * nx / l; img.data[o + 1] = 127.5 + 127.5 * ny / l; img.data[o + 2] = 127.5 + 127.5 / l; img.data[o + 3] = 255;
    }
    c.putImageData(img, 0, 0);
}, [1, 1]);
/** The row of painted tiles above: waves, two fish, a boat. */
export const frieze = () => paint(512, 128, (c, w, h) => {
    box(c, 0, 0, w, h, '#f1ecdc'); box(c, 0, 0, w, 11, '#2f6d86'); box(c, 0, h - 11, w, 11, '#2f6d86');
    const wave = (y, k, color, ph) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, h - 14); for (let x = 0; x <= w; x += 4) c.lineTo(x, y + Math.sin(x / w * TAU * 4 + ph) * k); c.lineTo(w, h - 14); c.fill(); };
    at(c, 384, 66, -0.05, 1, () => { poly(c, [[-34, 0], [36, 0], [22, 18], [-22, 18]], '#d2705a'); line(c, [[0, 0], [0, -42]], '#6b4a34', 4); poly(c, [[4, -42], [30, -6], [4, -6]], '#4a93a8'); poly(c, [[-3, -34], [-22, -6], [-3, -6]], '#e2b355'); });
    wave(78, 7, '#8cc5cc', 0); wave(92, 6, '#4a93a8', 1.6);
    for (const [x, y, s, k] of [[96, 48, 1, '#e2a24f'], [214, 58, -0.85, '#d2705a']]) at(c, x, y, 0, 1, () => { c.scale(s, Math.abs(s)); disc(c, 0, 0, 27, k, 15); poly(c, [[-22, 0], [-45, -15], [-40, 0], [-45, 15]], k); disc(c, 14, -4, 4, '#fff'); disc(c, 15, -4, 2, '#223'); for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2; c.beginPath(); c.arc(-10 + i * 8, 0, 8, -1, 1); c.stroke(); } });
    for (let i = 0; i < 4; i++) { box(c, i * 128 - 2, 0, 4, h, '#cfd3c8'); box(c, i * 128 + 2, 0, 1.4, h, 'rgba(255,255,255,0.6)'); }
    fade(c, w, h, [[0, 'rgba(255,255,255,0.25)'], [0.3, 'rgba(255,255,255,0)'], [0.8, 'rgba(20,50,60,0)'], [1, 'rgba(20,50,60,0.16)']]);
}, [1, 1]);
/** Seaweed, shells and little fish in chalky colours, one stripe of it 155 units wide. */
export const wallpaper = () => paint(512, 512, (c, w) => {
    const r = stream(64); box(c, 0, 0, w, w, '#fbf3df');
    for (let x = 0; x < w; x += 4) box(c, x, 0, 1.4, w, `rgba(150,120,70,${r(0.02, 0.07)})`);
    const twice = (x, y, fn) => { for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) if (x + dx > -130 && x + dx < w + 130 && y + dy > -130 && y + dy < w + 130) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); } };
    const weed = (x, color, ph) => { const X = y => x + Math.sin(y / w * TAU * 2 + ph) * 20; for (const d of [0, w, -w]) { line(c, Array.from({ length: 65 }, (_, i) => [X(i * 8) + d, i * 8]), color, 4); } for (let i = 0; i < 26; i++) { const y = i * w / 26, s = i % 2 ? 1 : -1; twice(X(y), y, () => { c.rotate(s * 0.9); disc(c, 0, -22, 6.5, color, 20); line(c, [[0, -6], [0, -36]], 'rgba(255,255,255,0.3)', 1.3); }); } };
    weed(128, '#a9c9b4', 0); weed(384, '#b8cfc4', 2);
    const fish = (x, y, s, color) => twice(x, y, () => { c.scale(s, Math.abs(s)); disc(c, 0, 0, 30, color, 16); poly(c, [[-24, 0], [-50, -17], [-43, 0], [-50, 17]], color); poly(c, [[-8, -14], [8, -27], [14, -12]], color); disc(c, 15, -4, 4, '#f3e8cf'); for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(243,232,207,0.8)'; c.lineWidth = 2.2; c.beginPath(); c.arc(-12 + i * 8, 0, 9, -1, 1); c.stroke(); } });
    fish(256, 90, 1, '#dfa48c'); fish(2, 330, -1, '#8fb9c0'); fish(262, 372, -0.9, '#e2c07c'); fish(8, 88, 0.8, '#e2c07c');
    const shell = (x, y, a, color) => twice(x, y, () => { c.rotate(a); c.fillStyle = color; c.beginPath(); c.moveTo(0, 20); c.arc(0, 0, 25, Math.PI * 0.85, Math.PI * 0.15); c.fill(); for (let i = -2; i <= 2; i++) line(c, [[0, 18], [Math.sin(i * 0.5) * 22, -Math.cos(i * 0.5) * 22]], 'rgba(243,232,207,0.85)', 2); });
    shell(256, 232, 0.2, '#e3b3a2'); shell(0, 210, -0.3, '#c9b6cf'); shell(254, 488, -0.2, '#b9ccb0'); shell(4, 460, 0.3, '#dfa48c');
    for (let i = 0; i < 26; i++) { c.strokeStyle = 'rgba(120,170,176,0.5)'; c.lineWidth = 1.8; c.beginPath(); c.arc(r(12, w - 12), r(12, w - 12), r(3, 8), 0, TAU); c.stroke(); }
}, [1, 1]);

// --- Outside, the mat, the sun ---
export const garden = () => paint(512, 384, (c, w, h) => {
    const r = stream(65); fade(c, w, h, [[0, '#9fd0ef'], [0.45, '#e4f1ee'], [0.6, '#fff3d2'], [1, '#c9dc9c']]);
    for (const [x, y, s] of [[90, 70, 1], [360, 50, 1.3], [250, 120, 0.7]]) for (const [a, b, q] of [[-30, 5, 16], [-10, -6, 24], [16, -2, 20], [36, 6, 12]]) disc(c, x + a * s, y + b * s, q * s, 'rgba(255,255,255,0.85)');
    box(c, 338, 150, 104, 130, '#f0dcc0'); poly(c, [[322, 156], [390, 98], [458, 156]], '#c2634c'); for (const x of [356, 402]) { box(c, x, 178, 24, 30, '#7fa9ba'); box(c, x + 11, 178, 2.5, 30, '#fff'); } box(c, 416, 100, 14, 34, '#b8573f');
    const crown = (x, y, s, dark, light) => { for (let i = 0; i < 90; i++) { const a = r(0, TAU), d = Math.sqrt(r()) * s; disc(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r(5, 13), Math.sin(a) * d < -s * 0.1 ? light : dark); } };
    box(c, 92, 190, 16, 110, '#7a5a40'); crown(100, 172, 78, '#5f9a56', '#8fc06a'); crown(498, 214, 60, '#4f8a5a', '#7db56c');
    box(c, 0, 286, w, 98, '#8fbf66'); for (let x = 6; x < w; x += 26) { box(c, x, 238, 17, 64, '#f7f2e4'); poly(c, [[x, 238], [x + 8.5, 226], [x + 17, 238]], '#f7f2e4'); } box(c, 0, 252, w, 7, '#efe7d2'); box(c, 0, 284, w, 7, '#efe7d2');
    crown(230, 316, 40, '#4f8f4e', '#76b05c'); crown(30, 330, 44, '#4f8f4e', '#76b05c'); crown(430, 332, 40, '#4f8f4e', '#76b05c');
    for (let i = 0; i < 70; i++) { const [x, y] = [[230, 312], [30, 326], [430, 328]][i % 3]; disc(c, x + r(-38, 38), y + r(-26, 20), r(3, 6), ['#ee8f8a', '#fff', '#f2c65a'][i % 3]); }
    fade(c, w, h, [[0, 'rgba(255,250,230,0.18)'], [1, 'rgba(255,244,210,0.3)']]);
});
export const bathMat = () => paint(512, 320, (c, w, h) => {
    const r = stream(66); box(c, 0, 0, w, h, '#f4ead4'); box(c, 18, 18, w - 36, h - 36, '#d9785f'); box(c, 32, 32, w - 64, h - 64, '#f4ead4');
    c.save(); c.beginPath(); c.rect(32, 32, w - 64, h - 64); c.clip(); for (let j = 0; j < 5; j++) line(c, Array.from({ length: 60 }, (_, i) => [i * 9, 68 + j * 46 + Math.sin(i * 0.52 + j) * 8]), 'rgba(110,180,190,0.35)', 7);
    at(c, w * 0.47, h / 2, 0, 1, () => { poly(c, [[70, 0], [164, -66], [140, 0], [164, 66]], '#2f7f95'); disc(c, 0, 0, 108, '#3f9db2', 64); poly(c, [[-10, -60], [36, -92], [58, -46]], '#2f7f95'); poly(c, [[0, 58], [34, 86], [44, 48]], '#2f7f95'); c.beginPath(); c.arc(-108, 0, 66, -1.2, 1.2); c.arc(-70, 0, 60, 1.2, -1.2, true); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fill(); for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) { c.strokeStyle = '#e9e2c8'; c.lineWidth = 6; c.beginPath(); c.arc(-14 + i * 26, j * 26, 15, -1.2, 1.2); c.stroke(); } disc(c, -66, -14, 14, '#fff'); disc(c, -69, -14, 7, '#22303a'); line(c, [[-104, 16], [-88, 22], [-74, 18]], '#22566a', 5); });
    for (const [x, y, q] of [[60, 74, 12], [84, 50, 8], [46, 112, 7]]) { c.strokeStyle = '#3f9db2'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, q, 0, TAU); c.stroke(); }
    c.restore(); for (let i = 0; i < 15000; i++) box(c, r(0, w), r(0, h), 2, 3.4, i % 2 ? 'rgba(255,255,255,0.2)' : 'rgba(70,40,30,0.15)'); // the loops
});
/** The light of the window as it falls on the floor; its edges are soft. */
export const sunPatch = () => paint(128, 128, (c, w, h) => {
    const img = c.createImageData(w, h), soft = (a, lo, hi, s) => Math.max(0, Math.min(1, (a - lo) / s)) * Math.max(0, Math.min(1, (hi - a) / s));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h, k = (soft(u, 0.05, 0.5, 0.05) + soft(u, 0.53, 0.95, 0.05)) * (soft(v, 0.06, 0.45, 0.06) + soft(v, 0.48, 0.94, 0.06)) * 255, o = (y * w + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = k; img.data[o + 3] = 255; }
    c.putImageData(img, 0, 0);
});

// --- Labels, prints, dials ---
export const SHEET = [1024, 512];
export const CELLS = {
    ship: [0, 0, 224, 256], whale: [224, 0, 224, 256], horse: [448, 0, 224, 256], sign: [672, 0, 192, 128], clock: [864, 0, 160, 160], dial: [672, 128, 128, 128], panel: [800, 160, 224, 96],
    foam: [0, 256, 192, 128], mint: [192, 256, 192, 128], rose: [384, 256, 192, 128], sun: [576, 256, 192, 128], sea: [768, 256, 192, 128],
    powder: [0, 384, 160, 128], crest: [160, 384, 256, 128], note: [416, 384, 128, 128], paste: [544, 384, 224, 64], drawer: [768, 384, 192, 64], soap: [544, 448, 128, 64],
};
const NAVY = '#264a63', FONT = 'Georgia, "Times New Roman", serif';
const label = (ground, ink, name, line2, art) => (c, w, h) => {
    box(c, 0, 0, w, h, ground); c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(7, 7, w - 14, h - 14); c.lineWidth = 1; c.strokeRect(12, 12, w - 24, h - 24);
    art(c, w / 2, 40); c.fillStyle = ink; c.textAlign = 'center'; c.font = `bold 27px ${FONT}`; c.fillText(name, w / 2, 88, w - 30); c.font = `italic 14px ${FONT}`; c.fillText(line2, w / 2, 108, w - 34);
};
const print = fn => (c, w, h) => { box(c, 0, 0, w, h, '#fbf6e8'); c.save(); c.beginPath(); c.rect(24, 24, w - 48, h - 60); c.clip(); fn(c, w, h); c.restore(); c.strokeStyle = NAVY; c.lineWidth = 2; c.strokeRect(24, 24, w - 48, h - 60); line(c, [[w / 2 - 34, h - 18], [w / 2 + 34, h - 18]], 'rgba(38,74,99,0.5)', 2); };
const PAINT = {
    ship: print((c, w, h) => { fade(c, w, h, [[0, '#f6d9a8'], [0.6, '#f3b98c'], [1, '#e59a7c']]); disc(c, 160, 78, 24, '#fff0c8'); at(c, 104, 150, -0.06, 1.2, () => { poly(c, [[-56, 0], [60, -8], [42, 26], [-40, 26]], '#6b4433'); for (const [x, t, q] of [[-22, 84, 26], [16, 96, 30]]) { line(c, [[x, 0], [x, -t]], '#4a3026', 3); for (const k of [0.3, 0.68]) poly(c, [[x - q, -t * k], [x + q, -t * k], [x + q * 0.8, -t * k - 26], [x - q * 0.8, -t * k - 26]], '#fbf3e0'); } }); for (let j = 0; j < 5; j++) line(c, Array.from({ length: 40 }, (_, i) => [i * 6, 184 + j * 13 + Math.sin(i * 0.6 + j * 1.7) * 5]), ['#3f8296', '#5fa3b0', '#2f6d86', '#7fbcc2', '#3f8296'][j], 13); }),
    whale: print((c, w, h) => { box(c, 0, 0, w, h, '#cfe5e4'); c.fillStyle = '#3f7f98'; c.beginPath(); c.moveTo(38, 150); c.bezierCurveTo(44, 74, 140, 78, 160, 132); c.bezierCurveTo(170, 142, 180, 130, 178, 108); c.lineTo(196, 96); c.lineTo(192, 124); c.bezierCurveTo(192, 172, 160, 186, 110, 186); c.bezierCurveTo(60, 186, 38, 176, 38, 150); c.fill(); c.fillStyle = '#e9f3ee'; c.beginPath(); c.moveTo(40, 160); c.bezierCurveTo(80, 168, 120, 166, 150, 176); c.bezierCurveTo(110, 192, 50, 188, 40, 160); c.fill(); disc(c, 66, 140, 5, '#1c2c38'); for (const s of [-1, 0, 1]) line(c, [[92, 86], [92 + s * 12, 58], [92 + s * 28, 50 - Math.abs(s) * -8]], '#6fb0c0', 5); }),
    horse: print((c, w, h) => { box(c, 0, 0, w, h, '#f4dccb'); const spine = Array.from({ length: 40 }, (_, i) => { const t = i / 39; return [112 + Math.sin(t * 5.2) * 20 - (t > 0.75 ? (t - 0.75) * 80 : 0), 66 + t * 128]; }); spine.forEach(([x, y], i) => disc(c, x, y, mix(17, 4, i / 39) + Math.sin(i / 39 * 3.14) * 9, '#d9835f')); spine.forEach(([x, y], i) => i % 3 || line(c, [[x - 9, y], [x + 9, y]], '#f1c08e', 3)); disc(c, 104, 60, 21, '#d9835f', 17); line(c, [[92, 62], [62, 72]], '#d9835f', 11); disc(c, 98, 56, 4, '#2c2320'); for (let i = 0; i < 4; i++) poly(c, [[96 + i * 10, 46], [102 + i * 10, 28], [108 + i * 10, 48]], '#c06a4a'); for (const [x, y, q] of [[56, 60, 6], [48, 42, 4], [170, 170, 8]]) { c.strokeStyle = '#6fa9ae'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, q, 0, TAU); c.stroke(); } }),
    sign(c, w, h) { box(c, 0, 0, w, h, '#2f6d86'); c.strokeStyle = '#f1ecdc'; c.lineWidth = 4; c.strokeRect(9, 9, w - 18, h - 18); at(c, w / 2, 66, 0, 1, () => { c.strokeStyle = '#f1ecdc'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(0, -34, 8, 0, TAU); c.moveTo(0, -26); c.lineTo(0, 36); c.moveTo(-20, -12); c.lineTo(20, -12); c.moveTo(-34, 12); c.quadraticCurveTo(-26, 36, 0, 36); c.quadraticCurveTo(26, 36, 34, 12); c.stroke(); }); },
    clock(c, w) { const m = w / 2; box(c, 0, 0, w, w, '#fbf6e8'); for (let i = 0; i < 60; i++) at(c, m, m, i / 60 * TAU, 1, () => box(c, -1, -70, i % 5 ? 1.5 : 4, i % 5 ? 5 : 12, NAVY)); c.fillStyle = NAVY; c.font = `bold 23px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, x, y] of [['12', 0, -48], ['3', 49, 1], ['6', 0, 50], ['9', -49, 1]]) c.fillText(t, m + x, m + y); at(c, m, m + 22, 0, 0.4, () => { poly(c, [[-34, 0], [36, 0], [22, 18], [-22, 18]], '#d2705a'); poly(c, [[2, -42], [30, -6], [2, -6]], '#4a93a8'); }); line(c, [[m, m], [m - 30, m - 22]], NAVY, 6); line(c, [[m, m], [m + 20, m - 50]], NAVY, 4); disc(c, m, m, 6, '#d2705a'); },
    dial(c, w) { const m = w / 2; box(c, 0, 0, w, w, '#f7f4ea'); for (let i = -10; i <= 10; i++) at(c, m, m, i * 0.2, 1, () => box(c, -1, -56, i % 5 ? 1.6 : 3, i % 5 ? 8 : 14, '#33434c')); line(c, [[m, m + 12], [m + 16, m - 40]], '#c9463a', 4); disc(c, m, m, 7, '#33434c'); c.fillStyle = '#33434c'; c.font = '14px sans-serif'; c.textAlign = 'center'; c.fillText('kg', m, m + 34); },
    panel(c, w, h) { box(c, 0, 0, w, h, '#12262b'); c.fillStyle = '#7ff0c0'; c.font = 'bold 52px "Courier New", monospace'; c.textAlign = 'center'; c.fillText('0:42', w / 2 - 20, 64); for (let i = 0; i < 3; i++) disc(c, w - 24, 24 + i * 24, 6, ['#5fe07a', '#f5c24a', '#7a3030'][i]); c.strokeStyle = 'rgba(127,240,192,0.4)'; c.strokeRect(10, 10, w - 60, h - 20); },
    foam: label('#f3f8f4', '#2b7f9c', 'BATH FOAM', 'a sea in every tub', (c, x, y) => { for (const [a, b, q] of [[-26, 6, 13], [-6, -4, 18], [18, 2, 15], [36, 9, 8]]) { disc(c, x + a, y + b, q, '#a9dcea'); disc(c, x + a - q * 0.3, y + b - q * 0.3, q * 0.25, '#fff'); } }),
    mint: label('#eef6e4', '#3c7a45', 'SEAWEED', 'shampoo for sailors', (c, x, y) => { for (const s of [-1, 0, 1]) line(c, [[x + s * 9, y + 18], [x + s * 15, y], [x + s * 24, y - 16]], '#6fb35c', 9); }),
    rose: label('#f7eef8', '#6a438c', 'LAVENDER', 'for hands and paws', (c, x, y) => { for (const s of [-1, 0, 1]) { line(c, [[x, y + 20], [x + s * 22, y - 8]], '#7a9a5a', 3); for (let i = 0; i < 5; i++) disc(c, x + s * (14 + i * 3), y + 2 - i * 6, 5, '#a985d0'); } }),
    sun: label('#fff6dc', '#b4562a', 'SUN OIL', 'against the red nose', (c, x, y) => { disc(c, x, y, 13, '#f2a93a'); for (let i = 0; i < 10; i++) at(c, x, y, i / 10 * TAU, 1, () => box(c, -2, -25, 4, 9, '#f2a93a')); }),
    sea: label('#eaf4f6', '#24566e', 'OLD SALT', 'soap for tarred hands', (c, x, y) => { poly(c, [[x - 24, y + 8], [x + 26, y + 8], [x + 16, y + 20], [x - 15, y + 20]], '#d2705a'); poly(c, [[x + 2, y - 24], [x + 22, y + 3], [x + 2, y + 3]], '#4a93a8'); }),
    powder(c, w, h) { box(c, 0, 0, w, h, '#2f6fc0'); c.fillStyle = '#f5c24a'; for (let i = 0; i < 16; i++) at(c, w / 2, 56, i / 16 * TAU, 1, () => poly(c, [[-7, -36], [0, -60], [7, -36]], '#f5c24a')); disc(c, w / 2, 56, 40, '#fff'); c.fillStyle = '#d2443a'; c.font = 'bold italic 33px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('BLUB', w / 2, 68); c.fillStyle = '#fff'; c.font = 'bold 14px Arial, sans-serif'; c.fillText('WHITER THAN GULLS', w / 2, 118, w - 14); },
    crest(c, w) { c.strokeStyle = c.fillStyle = '#ecd59a'; at(c, w / 2, 68, 0, 1, () => { c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(0, -40, 8, 0, TAU); c.moveTo(0, -32); c.lineTo(0, 34); c.moveTo(-20, -18); c.lineTo(20, -18); c.moveTo(-34, 8); c.quadraticCurveTo(-26, 34, 0, 34); c.quadraticCurveTo(26, 34, 34, 8); c.stroke(); }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) at(c, w / 2 + s * (46 + i * 13), 82 - i * i * 1.3, s * (0.9 - i * 0.12), 1, () => { disc(c, 0, -8, 4, '#ecd59a', 11); disc(c, s * 6, 7, 4, '#ecd59a', 11, s); }); for (const s of [-1, 1]) star(c, w / 2 + s * 36, 34, 7); },
    note(c, w, h) { box(c, 0, 0, w, h, '#fff3b8'); c.fillStyle = '#39506a'; c.font = '20px "Comic Sans MS", "Chalkboard SE", cursive'; c.textAlign = 'center'; c.fillText('teeth!', w / 2, 38); c.fillText('ears!', w / 2, 66); c.fillText('NO SHIPS', w / 2, 94, w - 12); line(c, [[18, 104], [w - 18, 102]], '#d2443a', 3); },
    paste(c, w, h) { box(c, 0, 0, w, h, '#fff'); poly(c, [[0, 0], [70, 0], [40, h], [0, h]], '#d2443a'); poly(c, [[w, 0], [w - 34, 0], [w - 64, h], [w, h]], '#3b78c9'); c.fillStyle = NAVY; c.font = 'bold italic 29px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('SHARKIE', w / 2 - 2, 42, 116); },
    drawer(c, w, h) { box(c, 0, 0, w, h, '#e4e9ea'); c.strokeStyle = '#9aa7ac'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); box(c, 48, 20, 96, 12, '#aab6ba'); box(c, 48, 32, 96, 3, '#fff'); },
    soap(c, w, h) { box(c, 0, 0, w, h, '#f3a9bb'); c.strokeStyle = '#d97f97'; c.lineWidth = 4; c.beginPath(); c.ellipse(w / 2, h / 2, 48, 22, 0, 0, TAU); c.stroke(); c.fillStyle = '#d97f97'; c.font = `bold 22px ${FONT}`; c.textAlign = 'center'; c.fillText('BLUB', w / 2, 40); },
};
export const labels = () => paint(...SHEET, c => { for (const [name, [x, y, w, h]] of Object.entries(CELLS)) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); PAINT[name](c, w, h); c.restore(); } });
