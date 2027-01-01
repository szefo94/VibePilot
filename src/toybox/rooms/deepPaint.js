/**
 * Everything painted in the deep. The sizes follow the graphics level.
 *
 *   STUFF   what things are made of: { paint() → a picture that repeats, bump: how deep its relief is, gloss, roughness }. The pictures are pale: the
 *           colour comes from the corners (deepKit.js)
 *             sand · rock · crust (corals, sponges) · plank · iron · grit (clay, bone, leaves) · cloth · knit · rubber · glaze (paint, tin, plastic)
 *   PICS    the flat pictures: plates, signs, the clock's face, wallpaper, for lookKit.js pictures()
 * Nothing three.js is built when this module loads.
 */
import { quality } from '../../core/quality.js';
import { canvasTexture, speckle, stream } from '../../world/roomKit.js';

/** As lookKit.js tex, but smaller still on the low level. */
const SCALE = { high: 1, medium: 0.7, low: 0.34 };
const tex = (w, h, paint, repeat) => { const k = SCALE[quality().name] ?? SCALE.low, t = canvasTexture(Math.round(w * k), Math.round(h * k), c => { c.scale(k, k); paint(c, w, h); }, repeat); t.colorSpace = THREE.NoColorSpace; return t; };
const TAU = Math.PI * 2, SANS = 'Arial, sans-serif', SERIF = 'Georgia, serif';
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const line = (c, pts, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const disc = (c, x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
const ring = (c, x, y, r, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
const text = (c, s, x, y, font, color, align = 'center') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
/** Something drawn so that it goes on at the other edge. */
const wrap = (w, h, x, y, r, fn) => { for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) if (x + a > -r && x + a < w + r && y + b > -r && y + b < h + r) fn(x + a, y + b); };
const fade = (c, x, y, r, color, k) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${color},${k})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };

/** Noise that closes on itself after `p` cells. */
const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function soft(u, v, p, s) { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b), h = (q, w) => hash((q % p + p) % p, (w % p + p) % p, s); return (h(i, j) * (1 - e) + h(i + 1, j) * e) * (1 - f) + (h(i, j + 1) * (1 - e) + h(i + 1, j + 1) * e) * f; }
const layers = (u, v, p, s, n = 4) => { let sum = 0, k = 0.5; for (let i = 0; i < n; i++, p *= 2, k /= 2) sum += k * soft(u, v, p, s + i); return sum; };
/** A grey picture worked out point by point: fn(u, v) → 0 … 1. */
function field(c, w, h, n, fn) {
    const own = document.createElement('canvas'); own.width = own.height = n; const q = own.getContext('2d'), img = q.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = Math.max(0, Math.min(1, fn(i / n, j / n))) * 255, o = (j * n + i) * 4; img.data[o] = k; img.data[o + 1] = k; img.data[o + 2] = k * 0.985; img.data[o + 3] = 255; }
    q.putImageData(img, 0, 0); c.drawImage(own, 0, 0, w, h);
}

const sand = () => tex(1024, 1024, (c, w, h) => {
    // Ripples the current has laid: steep on one side, broken where two of them run together
    field(c, w, h, 384, (u, v) => { const bend = 0.05 * Math.sin(TAU * (u + 0.2)) + 0.03 * Math.sin(TAU * (2 * u + v)) + 0.05 * layers(u, v, 4, 3, 2), x = ((v + bend) * 15) % 1, up = x < 0.7 ? x / 0.7 : (1 - x) / 0.3, calm = Math.min(1, 1.5 * soft(u, v, 3, 9)); return 0.74 + 0.25 * (up * up * (3 - 2 * up) - 0.45) * calm + 0.2 * (layers(u, v, 24, 5, 3) - 0.45); });
    const r = stream(6); speckle(c, w, h, r, 5200, ['rgba(255,255,244,0.3)', 'rgba(40,44,40,0.24)', 'rgba(255,250,230,0.2)', 'rgba(70,62,50,0.2)'], 0.5, 1.9);
    for (let i = 0; i < 90; i++) { const q = r(2, 6.5), a = r(0, TAU), tone = ['#8f8c80', '#b9b4a2', '#dcd6c4', '#77796f'][i % 4]; wrap(w, h, r(0, w), r(0, h), 12, (x, y) => { c.fillStyle = 'rgba(30,34,30,0.35)'; c.beginPath(); c.ellipse(x + 1.5, y + 2.4, q, q * 0.7, a, 0, TAU); c.fill(); c.fillStyle = tone; c.beginPath(); c.ellipse(x, y, q, q * 0.7, a, 0, TAU); c.fill(); }); }
    for (let i = 0; i < 26; i++) { const q = r(4, 9), a = r(0, TAU); wrap(w, h, r(0, w), r(0, h), 12, (x, y) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#f0e8d8'; c.beginPath(); c.moveTo(0, q * 0.5); c.arc(0, 0, q, Math.PI * 1.12, Math.PI * 1.88); c.fill(); for (let k = -2; k <= 2; k++) line(c, [[0, q * 0.4], [k * q * 0.36, -q * 0.85]], 'rgba(120,100,84,0.6)', 0.8); c.restore(); }); }
}, [1, 1]);
const rock = () => tex(1024, 1024, (c, w, h) => {
    field(c, w, h, 320, (u, v) => { const n = layers(u, v, 5, 11, 5), bed = (v * 9 + 1.4 * soft(u, v, 3, 2)) % 1, crack = Math.abs(layers(u, v, 4, 40, 3) - 0.44); return 0.5 + 0.62 * n + 0.1 * (bed < 0.12 ? -1 : 0.1) - 0.34 * Math.max(0, 1 - crack / 0.014); });
    const r = stream(21); for (let i = 0; i < 70; i++) { const q = r(8, 34), light = i % 3; wrap(w, h, r(0, w), r(0, h), q, (x, y) => fade(c, x, y, q, light ? '225,228,214' : '30,40,40', light ? 0.3 : 0.34)); }
    speckle(c, w, h, r, 3600, ['rgba(255,255,255,0.22)', 'rgba(20,26,28,0.26)'], 0.6, 2.4);
}, [1, 1]);
const crust = () => tex(512, 512, (c, w, h) => { const r = stream(22); box(c, 0, 0, w, h, '#dcd8d0'); for (let i = 0; i < 620; i++) { const q = r(5, 11); wrap(w, h, r(0, w), r(0, h), q, (x, y) => { disc(c, x, y + 1.4, q, 'rgba(50,40,50,0.4)'); disc(c, x, y, q * 0.86, '#f8f5ef'); disc(c, x, y, q * 0.34, 'rgba(70,52,66,0.55)'); }); } }, [1, 1]);
const plank = () => tex(512, 512, (c, w, h) => {
    const r = stream(23); box(c, 0, 0, w, h, '#cfc8bb'); for (let i = 0; i < 260; i++) { const x = r(0, w), a = r(2, 9), ph = r(0, 6.28), f = i % 3 + 1, pts = []; for (let y = 0; y <= h; y += 16) pts.push([x + Math.sin(y / h * TAU * f + ph) * a, y]); line(c, pts, `rgba(${i % 4 ? '58,42,30' : '255,248,232'},${r(0.1, 0.42)})`, r(0.8, 3)); }
    for (let i = 0; i < 24; i++) { const q = r(1.6, 4); disc(c, r(0, w), r(0, h), q, 'rgba(24,18,14,0.75)', q * 1.5); } for (let i = 0; i < 30; i++) { const q = r(20, 60); wrap(w, h, r(0, w), r(0, h), q, (x, y) => fade(c, x, y, q, '70,92,62', 0.24)); }
}, [1, 1]);
const iron = () => tex(512, 512, (c, w, h) => {
    field(c, w, h, 192, (u, v) => 0.8 + 0.4 * layers(u, v, 6, 31, 4)); const r = stream(24); for (let i = 0; i < 46; i++) { const q = r(8, 40); wrap(w, h, r(0, w), r(0, h), q, (x, y) => fade(c, x, y, q, i % 3 ? '150,92,52' : '120,176,152', i % 3 ? 0.34 : 0.3)); }
    speckle(c, w, h, r, 900, ['rgba(50,26,14,0.5)', 'rgba(255,240,214,0.35)'], 0.7, 3); for (let i = 0; i < 60; i++) { const x = r(0, w), y = r(0, h), l = r(10, 46), a = r(0, TAU); line(c, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 'rgba(255,250,236,0.35)', 0.8); }
}, [1, 1]);
const grit = () => tex(256, 256, (c, w, h) => { const r = stream(25); field(c, w, h, 96, (u, v) => 0.72 + 0.34 * layers(u, v, 5, 7, 3)); speckle(c, w, h, r, 1500, ['rgba(40,40,34,0.16)', 'rgba(255,255,250,0.26)'], 0.5, 2); }, [1, 1]);
const cloth = () => tex(256, 256, (c, w, h) => { const r = stream(26); box(c, 0, 0, w, h, '#e6e2dc'); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const up = (x + y) / 8 % 2; box(c, x + 1, y + 1, up ? 7 : 6, up ? 6 : 7, `rgba(${up ? '255,255,255' : '60,50,56'},${r(0.1, 0.26)})`); } for (let i = 0; i < 16; i++) { const q = r(20, 50); wrap(w, h, r(0, w), r(0, h), q, (x, y) => fade(c, x, y, q, i % 2 ? '40,40,50' : '255,255,255', 0.16)); } }, [1, 1]);
const knit = () => tex(256, 256, (c, w, h) => { const s = 16; box(c, 0, 0, w, h, '#6f6a64'); for (let y = -s; y < h + s; y += s) for (let x = 0; x < w; x += s) for (const k of [-1, 1]) { c.save(); c.translate(x + s / 2 + k * s * 0.25, y + s / 2); c.rotate(k * -0.5); disc(c, 0, 0, s * 0.25, '#b8b2aa', s * 0.66); disc(c, -0.8, -1, s * 0.15, '#fbf8f2', s * 0.5); c.restore(); } }, [1, 1]);
const rubber = () => tex(256, 256, (c, w, h) => { const r = stream(27); field(c, w, h, 64, (u, v) => 0.84 + 0.18 * layers(u, v, 3, 17, 3)); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = (x + (y % 2) / 2) * 16, b = y * 16; disc(c, a + 4, b + 5, 3.4, 'rgba(70,50,20,0.22)'); disc(c, a + 3.6, b + 4, 2.8, 'rgba(255,255,255,0.4)'); } for (let i = 0; i < 12; i++) { const x = r(0, w), y = r(0, h); line(c, [[x, y], [x + r(-30, 30), y + r(-10, 10)]], 'rgba(90,70,30,0.3)', 1); } }, [1, 1]);
const glaze = () => tex(256, 256, (c, w, h) => { const r = stream(28); field(c, w, h, 64, (u, v) => 0.84 + 0.2 * layers(u, v, 4, 27, 3)); for (let i = 0; i < 70; i++) { const x = r(0, w), y = r(0, h), l = r(4, 24), a = r(0, TAU); line(c, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], i % 2 ? 'rgba(255,255,255,0.4)' : 'rgba(40,40,40,0.2)', 0.8); } speckle(c, w, h, r, 130, ['rgba(70,60,50,0.3)'], 0.6, 2.4); }, [1, 1]);

export const STUFF = {
    sand: { paint: sand, bump: 2.4 }, rock: { paint: rock, bump: 5 }, crust: { paint: crust, gloss: 0.12 }, plank: { paint: plank, bump: 1.6 }, iron: { paint: iron, gloss: 0.55, roughness: 0.45 }, grit: { paint: grit },
    cloth: { paint: cloth }, knit: { paint: knit, bump: 1.4 }, rubber: { paint: rubber, gloss: 0.6, roughness: 0.35 }, glaze: { paint: glaze, gloss: 0.6, roughness: 0.35 },
};

// --- Flat pictures ---
const sign = (c, w, h, color, edge = '#f4f0e0') => { box(c, 0, 0, w, h, edge); box(c, 7, 7, w - 14, h - 14, color); }, rust = (c, w, h, seed, n = 14) => { const r = stream(seed); for (let i = 0; i < n; i++) { const side = i % 2, x = side ? r(0, w) : (i % 4 ? 4 : w - 4), y = side ? (i % 3 ? 4 : h - 4) : r(0, h), q = r(8, 26); fade(c, x, y, q, '112,58,26', 0.9); } };
export const PICS = {
    dial: [256, 256, (c, w) => { const m = w / 2; disc(c, m, m, m, '#8a6a34'); disc(c, m, m, m - 8, '#efe6cc'); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; line(c, [[m + Math.sin(a) * 108, m + Math.cos(a) * 108], [m + Math.sin(a) * (i % 5 ? 103 : 97), m + Math.cos(a) * (i % 5 ? 103 : 97)]], '#3a2e22', i % 5 ? 1.4 : 4); } 'XII I II III IIII V VI VII VIII IX X XI'.split(' ').forEach((s, i) => { c.save(); c.translate(m, m); c.rotate(i / 12 * TAU); text(c, s, 0, -70, `700 26px ${SERIF}`, '#2a2018'); c.restore(); }); ring(c, m, m, 54, '#b08c4c', 2); text(c, 'Głębia', m, m + 34, `italic 17px ${SERIF}`, '#5a4630'); fade(c, 190, 200, 60, '96,110,70', 0.5); }],
    plate: [256, 104, (c, w, h) => { box(c, 0, 0, w, h, '#a87c30'); box(c, 5, 5, w - 10, h - 10, '#e6c26a'); box(c, 9, 9, w - 18, h - 18, '#c89a44'); text(c, 'DZWON NURKOWY Nº 3', w / 2, 40, `700 19px ${SERIF}`, '#3c2810'); text(c, 'dla wszystkich, którzy się zgubili', w / 2, 66, `italic 14px ${SERIF}`, '#3c2810'); text(c, '★ 1957 ★', w / 2, 88, `700 14px ${SERIF}`, '#3c2810'); for (const x of [15, w - 15]) for (const y of [15, h - 15]) disc(c, x, y, 4, '#7c5a20'); }],
    street: [256, 72, (c, w, h) => { sign(c, w, h, '#1f4f8c'); text(c, 'ul. Zapomniana', w / 2, 46, `700 29px ${SANS}`, '#f4f0e0'); rust(c, w, h, 3); }],
    swim: [200, 150, (c, w, h) => { sign(c, w, h, '#f2ecd8', '#b8382e'); text(c, 'KĄPIEL', w / 2, 62, `900 38px ${SANS}`, '#b8382e'); text(c, 'WZBRONIONA', w / 2, 100, `900 25px ${SANS}`, '#b8382e'); text(c, '(już za późno)', w / 2, 128, `italic 15px ${SERIF}`, '#5a4a40'); rust(c, w, h, 5, 18); }],
    hire: [256, 110, (c, w, h) => { box(c, 0, 0, w, h, 'rgba(0,0,0,0)'); text(c, 'Wypożyczalnia', w / 2, 36, `italic 700 32px ${SERIF}`, '#2f6f92'); text(c, 'ŁABĘDŹ', w / 2, 72, `900 30px ${SANS}`, '#c04438'); text(c, '5 zł / godz.', w / 2, 100, `700 21px ${SANS}`, '#2f6f92'); }],
    seven: [110, 110, (c, w) => { disc(c, w / 2, w / 2, 52, '#f4f0e4'); ring(c, w / 2, w / 2, 48, '#c04438', 6); text(c, '7', w / 2, 83, `900 82px ${SANS}`, '#2f6f92'); }],
    lever: [120, 150, (c, w, h) => { sign(c, w, h, '#26303a', '#e8c04a'); text(c, 'ŚWIATŁO', w / 2, 36, `900 21px ${SANS}`, '#f4e6a8'); c.fillStyle = '#ffd24a'; c.beginPath(); for (const [x, y] of [[68, 46], [36, 94], [58, 94], [48, 136], [86, 80], [63, 80], [80, 46]]) c.lineTo(x, y); c.fill(); }],
    wallpaper: [256, 200, (c, w, h) => { box(c, 0, 0, w, h, '#e6b4ba'); for (let x = 0; x < w; x += 32) box(c, x, 0, 16, h, '#f0cccc'); const r = stream(8); for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { const a = x * 32 + 8 + (y % 2) * 16, b = y * 40 + 22; for (let k = 0; k < 5; k++) disc(c, a + Math.sin(k * 1.257) * 5, b + Math.cos(k * 1.257) * 5, 3.6, '#c0566a'); disc(c, a, b, 2.6, '#f0d070'); line(c, [[a, b + 8], [a + r(-3, 3), b + 17]], '#6a9060', 2); } box(c, 0, h - 16, w, 16, '#f6ece0'); fade(c, 220, 30, 70, '90,110,80', 0.5); fade(c, 20, 170, 60, '90,110,80', 0.5); }],
    portrait: [110, 130, (c, w, h) => { box(c, 0, 0, w, h, '#9a7030'); box(c, 6, 6, w - 12, h - 12, '#e0b860'); box(c, 13, 13, w - 26, h - 26, '#3c5a62'); disc(c, w / 2, 110, 32, '#f0c83a', 26); disc(c, w / 2, 64, 22, '#f0c83a'); disc(c, w / 2, 76, 13, '#e88030', 5); for (const x of [-8, 8]) disc(c, w / 2 + x, 58, 3, '#14161a'); box(c, w / 2 - 20, 36, 40, 7, '#202428'); box(c, w / 2 - 13, 16, 26, 22, '#202428'); }],
    rug: [170, 120, (c, w, h) => { box(c, 0, 0, w, h, '#7a3440'); for (const [d, color] of [[6, '#e0c088'], [12, '#3c5670'], [22, '#a84c4c']]) box(c, d, d, w - 2 * d, h - 2 * d, color); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#3c5670' : '#e0c088'; c.beginPath(); const q = 36 - i * 9; c.moveTo(w / 2 - q * 1.4, h / 2); c.lineTo(w / 2, h / 2 - q); c.lineTo(w / 2 + q * 1.4, h / 2); c.lineTo(w / 2, h / 2 + q); c.fill(); } }],
    letter: [150, 100, (c, w, h) => { box(c, 0, 0, w, h, '#ece2c6'); line(c, [[0, 0], [w / 2, 54], [w, 0]], '#b8a880', 2); box(c, w - 34, 8, 26, 30, '#c0584a'); ring(c, w - 36, 34, 13, '#3c4a5a', 2); for (let i = 0; i < 3; i++) line(c, [[20, 64 + i * 11], [84 - i * 9, 63 + i * 11]], 'rgba(60,60,90,0.75)', 2); }],
    label: [90, 64, (c, w, h) => { box(c, 0, 0, w, h, '#e8dcb8'); ring(c, w / 2, 26, 15, '#3c6a50', 3); text(c, '⚓', w / 2, 34, `20px ${SANS}`, '#3c6a50'); text(c, 'OCET 10%', w / 2, 56, `700 12px ${SANS}`, '#5a3a2a'); }],
    map: [180, 130, (c, w, h) => { box(c, 0, 0, w, h, '#dcc896'); const r = stream(4); for (let i = 0; i < 8; i++) fade(c, r(0, w), r(0, h), 34, '120,84,40', 0.3); c.fillStyle = '#9a9a5c'; c.beginPath(); c.ellipse(96, 62, 50, 32, 0.3, 0, TAU); c.fill(); for (let i = 0; i < 9; i++) line(c, [[24 + i * 14, 104 - Math.sin(i) * 8 - i * 5], [31 + i * 14, 101 - Math.sin(i + 0.5) * 8 - i * 5]], '#7a2c20', 3); for (const k of [-1, 1]) line(c, [[142, 50 - 9 * k], [160, 50 + 9 * k]], '#c02c20', 5); }],
};
