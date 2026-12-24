/**
 * The faces of the raid under the World Tree for the comms panel: painters for ui/portraits.js, in its space of 100 × 116. `p` is the
 * moment: { t, open (the mouth), m (mood: brow, lift, lid, smile), blink, dx, dy (the turn), look }.
 */
import { addFace, brush } from '../../ui/portraits.js';

const { blob, poly, line, curve, oval, grad } = brush;
/** Two eyes that blink, look about and take the mood; lamp: they shine instead of having a white. */
function eyes(c, p, { x = 10, y = 48, r = 5, iris = '#2a2020', white = '#f4f0e6', lamp = null, brow = '#2a1c18', thick = 2.4 }) {
    const open = Math.max(0.06, p.m.lid * (1 - p.blink));
    for (const s of [-1, 1]) {
        const cx = 50 + s * x, inner = y - r - 2.4 - p.m.lift - p.m.brow, outer = y - r - 2 - p.m.lift + p.m.brow * 0.4;
        if (lamp) { c.globalAlpha = 0.35; oval(c, cx, y, r * 1.7, r * 1.7 * open, lamp); c.globalAlpha = 1; }
        oval(c, cx, y, r, r * open, lamp ?? white); oval(c, cx + p.look * 1.4 + p.dx * 0.3, y, r * 0.48, r * 0.5 * Math.min(1, open * 1.2), lamp ? '#fff6d8' : iris); if (!lamp) oval(c, cx + p.look - 1, y - 1.4, r * 0.18, r * 0.18 * open, '#ffffff');
        if (brow) line(c, [[cx - s * r * 0.9, inner], [cx + s * r * 1.15, outer]], brow, thick);
    }
}
/** A mouth between two corners, opened by the voice. */
function mouth(c, p, { y = 70, w = 9, dark = '#3a0f14', lip = '#6a2a28', teeth = null }) {
    const up = p.m.smile * 2, o = p.open * 8; blob(c, [[50 - w, y - up], [50, y - 0.6], [50 + w, y - up], [50 + w * 0.7, y + o * 0.8 + 0.6], [50, y + o + 1.2 + up * 0.3], [50 - w * 0.7, y + o * 0.8 + 0.6]], dark, lip, 1.4);
    if (teeth) for (let i = -2; i <= 2; i++) poly(c, [[50 + i * w * 0.32 - 1.6, y - up * 0.3], [50 + i * w * 0.32 + 1.6, y - up * 0.3], [50 + i * w * 0.32, y + 1.4 + o * 0.45]], teeth);
}
const turned = (c, p, k, draw) => { c.save(); c.translate(p.dx * k, p.dy * k); c.rotate(p.dx * 0.008); draw(); c.restore(); };

addFace('raid.button', { noise: 0.05, paint(c, p) { // tin: enamel, a bearskin, a moustache as wide as his face
    blob(c, [[50, 84], [78, 88], [98, 98], [104, 124], [-4, 124], [2, 98], [22, 88]], grad(c, 8, 86, 92, 120, '#e0493c', '#b02a26', '#6e1616')); poly(c, [[30, 86], [70, 86], [60, 124], [40, 124]], '#f0e4c8'); for (let i = 0; i < 4; i++) { oval(c, 42, 93 + i * 8, 2.4, 2.4, '#f2c24a'); oval(c, 58, 93 + i * 8, 2.4, 2.4, '#c8932a'); }
    for (const s of [-1, 1]) { oval(c, 50 + s * 38, 95, 13, 5.4, '#f2c24a'); for (let i = -3; i <= 3; i++) line(c, [[50 + s * 38 + i * 3.6, 97], [50 + s * 38 + i * 3.9, 106]], '#c8932a', 2.2); }
    turned(c, p, 0.7, () => {
        blob(c, [[50, 34], [70, 38], [74, 56], [68, 76], [50, 86], [32, 76], [26, 56], [30, 38]], grad(c, 28, 36, 74, 84, '#ffe0c2', '#f0b48c', '#b06a4c')); c.globalAlpha = 0.6; oval(c, 34, 61, 6, 5, '#e8604a'); oval(c, 66, 61, 6, 5, '#d04a3a'); c.globalAlpha = 0.7; blob(c, [[34, 42], [44, 38], [40, 50], [33, 54]], '#fff4e4'); c.globalAlpha = 1;
        blob(c, [[22, 46], [18, 20], [32, 1], [50, -4], [68, 1], [82, 20], [78, 46], [64, 40], [50, 38.5], [36, 40]], grad(c, 20, 0, 80, 46, '#3a3444', '#1b1822', '#0c0a10')); for (let i = 0; i < 12; i++) curve(c, [25 + i * 4.6, 40 - Math.sin(i / 11 * Math.PI) * 4], [24 + i * 4.8, 26], [28 + i * 4.2, 14], '#4a4456', 0.8);
        blob(c, [[43, 17], [57, 17], [58, 29], [50, 34], [42, 29]], '#f2c24a', '#8a6018', 1); line(c, [[27, 42], [30, 66], [44, 82]], '#c8932a', 1.6); line(c, [[73, 42], [70, 66], [56, 82]], '#a87420', 1.6);
        eyes(c, p, { x: 10, y: 51, r: 4.4, iris: '#2a4a7a', brow: '#33222a', thick: 3 }); blob(c, [[46, 58], [50, 53], [54, 58], [53, 63], [47, 63]], '#e8946e'); mouth(c, p, { y: 73, w: 7 });
        const q = p.open * 2 - p.m.smile; for (const s of [-1, 1]) blob(c, [[50, 65], [50 + s * 10, 65], [50 + s * 22, 69 + q], [50 + s * 32, 60 + q * 0.6], [50 + s * 27, 72 + q], [50 + s * 12, 73], [50, 70]], '#33222a');
    });
} });
addFace('raid.tamtam', { noise: 0.05, paint(c, p) { // a wind-up monkey: fez, big ears, bigger teeth
    blob(c, [[50, 84], [74, 88], [92, 100], [96, 124], [4, 124], [8, 100], [26, 88]], grad(c, 10, 88, 90, 118, '#d8483a', '#a82c2a', '#601418')); for (const x of [32, 50, 68]) line(c, [[x, 86], [x + (x - 50) * 0.3, 124]], '#f2c24a', 3); for (const s of [-1, 1]) { const a = Math.sin(p.t * 7) * 3 * (0.3 + p.open); oval(c, 50 + s * (44 - a), 104, 6, 17, '#f2c24a'); oval(c, 50 + s * (43 - a), 104, 2, 7, '#a87420'); }
    turned(c, p, 0.9, () => {
        for (const s of [-1, 1]) { oval(c, 50 + s * 31, 48, 12, 13, '#7a4a2c'); oval(c, 50 + s * 31, 48, 7.4, 8.6, '#e8b088'); }
        blob(c, [[50, 16], [72, 24], [78, 46], [70, 66], [50, 74], [30, 66], [22, 46], [28, 24]], grad(c, 26, 18, 76, 72, '#a06a40', '#7a4a2c', '#4a2a18')); blob(c, [[50, 34], [62, 28], [72, 38], [68, 54], [74, 68], [64, 82], [50, 86], [36, 82], [26, 68], [32, 54], [28, 38], [38, 28]], grad(c, 30, 30, 70, 84, '#ffd8b4', '#f0b48c', '#c07a58'));
        eyes(c, p, { x: 11, y: 45, r: 7, iris: '#5a2a10', brow: '#4a2a18' }); oval(c, 47, 58, 1.3, 1.8, '#6a3420'); oval(c, 53, 58, 1.3, 1.8, '#6a3420'); const o = p.open * 9; blob(c, [[34, 66], [50, 64], [66, 66], [62, 74 + o], [50, 78 + o], [38, 74 + o]], '#5a1418'); c.fillStyle = '#fffaf0'; c.fillRect(38, 65.4, 24, 4.4); c.fillRect(40, 72 + o, 20, 3.6); for (let i = 0; i < 6; i++) line(c, [[38 + i * 4.8, 65.4], [38 + i * 4.8, 69.6]], '#c8b8a0', 0.7);
        poly(c, [[34, 24], [38, 2], [62, 2], [66, 24]], '#c03028'); poly(c, [[52, 2], [62, 2], [66, 24], [56, 25]], '#8a1c1c'); line(c, [[34, 23], [50, 25.4], [66, 23]], '#f2c24a', 3); curve(c, [50, 2], [70, 1], [72 + Math.sin(p.t * 3) * 3, 16], '#f2c24a', 1.6);
    });
} });
addFace('raid.moss', { noise: 0.04, paint(c, p) { // a gnome as old as the roots: a hat of moss, braids, a lantern of fireflies
    blob(c, [[50, 86], [72, 90], [90, 102], [94, 124], [6, 124], [10, 102], [28, 90]], grad(c, 10, 88, 90, 120, '#4f8a62', '#2f5f4a', '#16362c')); blob(c, [[34, 86], [50, 92], [66, 86], [72, 98], [50, 108], [28, 98]], '#e8dcc0'); for (let i = 0; i < 5; i++) oval(c, 32 + i * 9, 98 + (i % 2) * 3, 2, 2, ['#e8b0e0', '#9ad0ff', '#fff0a0'][i % 3]);
    for (let i = 0; i < 5; i++) { const a = p.t * (0.7 + i * 0.13) + i * 2; c.globalAlpha = 0.5 + 0.5 * Math.sin(p.t * 3 + i * 2); oval(c, 50 + Math.cos(a) * 42, 36 + Math.sin(a * 1.3) * 30, 1.7, 1.7, '#fff6a8'); } c.globalAlpha = 1;
    turned(c, p, 0.7, () => {
        for (const s of [-1, 1]) { const x = 50 + s * 25; for (let i = 0; i < 6; i++) oval(c, x + s * Math.sin(i * 0.9) * 2, 58 + i * 8, 5.4 - i * 0.4, 5, i % 2 ? '#e8e8ea' : '#c8c8d0'); oval(c, x + s * 1.6, 101, 3.6, 2.6, '#c04a5a'); blob(c, [[50 + s * 22, 48], [50 + s * 36, 42], [50 + s * 33, 55], [50 + s * 23, 60]], '#e0a888'); }
        blob(c, [[50, 32], [68, 36], [75, 54], [68, 74], [50, 84], [32, 74], [25, 54], [32, 36]], grad(c, 28, 34, 74, 82, '#f6d4ba', '#dba688', '#9c6650')); c.globalAlpha = 0.5; oval(c, 34, 62, 6.4, 5, '#e8806a'); oval(c, 66, 62, 6.4, 5, '#d06a58'); c.globalAlpha = 0.55; for (const s of [-1, 1]) for (const k of [0, 1, 2]) curve(c, [50 + s * 18, 49 + k * 3], [50 + s * 21, 48.6 + k * 3.4], [50 + s * 24, 47 + k * 4.4], '#9c6650', 0.8); for (const y of [40, 43]) curve(c, [40, y], [50, y - 1.6], [60, y], '#b0785e', 0.8); c.globalAlpha = 1;
        eyes(c, p, { x: 10, y: 52, r: 4.4, iris: '#2f7f6a', brow: '#eeeef2', thick: 3.4 }); oval(c, 50, 62, 6, 5.4, '#e8a084'); oval(c, 48.4, 60.4, 2, 1.6, '#fbd8c0'); mouth(c, p, { y: 74, w: 8 });
        blob(c, [[18, 43], [30, 34], [40, 8], [58, -8], [74, -4], [66, 6], [68, 24], [72, 35], [82, 43], [50, 37]], grad(c, 22, 0, 80, 44, '#6fae5a', '#467a40', '#254a2a')); for (let i = 0; i < 16; i++) oval(c, 27 + (i * 17) % 48, 38 - ((i * 11) % 26) * (1 - Math.abs(i % 8 - 4) / 8), 2.6, 1.8, i % 2 ? '#86c86a' : '#355f34'); oval(c, 32, 35, 3.4, 2.8, '#d8483a'); oval(c, 31, 34, 0.8, 0.7, '#ffffff'); oval(c, 33.4, 35.6, 0.7, 0.6, '#ffffff');
    });
} });
addFace('raid.frost', { noise: 0.16, paint(c, p) { // an ice lolly for a skull
    blob(c, [[50, 88], [78, 86], [100, 94], [106, 124], [-6, 124], [0, 94], [22, 86]], grad(c, 6, 86, 94, 120, '#4f86c4', '#2f5688', '#142a4a')); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) if (i < 4) poly(c, [[50 + s * (22 + i * 8), 92], [50 + s * (29 + i * 8), 92], [50 + s * (26 + i * 9), 72 - i % 2 * 8]], i % 2 ? '#e8f8ff' : '#a8dcf4');
    poly(c, [[45, 78], [55, 78], [55, 104], [45, 104]], '#d9b27a');
    turned(c, p, 0.7, () => {
        blob(c, [[50, 10], [70, 13], [76, 30], [76, 66], [72, 82], [50, 85], [28, 82], [24, 66], [24, 30], [30, 13]], grad(c, 26, 12, 76, 84, '#ff9ab0', '#e0486c', '#8a2444')); c.save(); c.beginPath(); c.rect(24, 14, 52.4, 17); c.fillStyle = '#ffd98a'; c.fill(); c.restore(); blob(c, [[26, 33], [26, 14], [34, 10], [66, 10], [74, 14], [74, 33], [66, 30], [58, 35], [50, 31], [41, 36], [33, 31]], grad(c, 26, 10, 74, 34, '#fff0c0', '#ffd36a', '#d89a3a'));
        blob(c, [[62, 6], [80, 4], [84, 26], [74, 27], [70, 19], [62, 17]], '#0a1018'); c.globalAlpha = 0.45; blob(c, [[31, 38], [37, 37], [35, 72], [30, 68]], '#ffffff'); c.globalAlpha = 1; for (let i = 0; i < 5; i++) poly(c, [[28 + i * 9, 12], [35 + i * 9, 12], [31 + i * 10, -6 - (i % 2) * 7]], i % 2 ? '#e8f8ff' : '#a8dcf4');
        for (const s of [-1, 1]) oval(c, 50 + s * 12, 50, 9, 9.6, '#2a0a18', s * 0.2); eyes(c, p, { x: 12, y: 50.4, r: 4, lamp: '#7af0ff', brow: '#e8f8ff', thick: 3 }); poly(c, [[50, 57], [54, 65], [46, 65]], '#2a0a18'); const o = p.open * 7; c.fillStyle = '#2a0a18'; c.fillRect(34, 69, 32, 6 + o); for (let i = 0; i < 6; i++) { poly(c, [[34.6 + i * 5.3, 69], [39 + i * 5.3, 69], [36.8 + i * 5.3, 75]], '#e8f8ff'); poly(c, [[34.6 + i * 5.3, 75.4 + o], [39 + i * 5.3, 75.4 + o], [36.8 + i * 5.3, 71 + o]], '#a8dcf4'); }
    }); c.globalAlpha = 0.4; for (let i = 0; i < 9; i++) oval(c, (i * 23 + p.t * 9) % 104, (i * 31 + p.t * 17) % 116, 1.2, 1.2, '#ffffff'); c.globalAlpha = 1;
} });
addFace('raid.nightcap', { noise: 0.12, paint(c, p) { // a bat of good family, in his pyjamas
    for (const s of [-1, 1]) blob(c, [[50 + s * 16, 92], [50 + s * 40, 70], [50 + s * 56, 80], [50 + s * 54, 124], [50 + s * 10, 124]], '#4a3a56'); blob(c, [[50, 84], [70, 88], [84, 100], [88, 124], [12, 124], [16, 100], [30, 88]], '#e8dcc4'); for (let i = 0; i < 5; i++) line(c, [[24 + i * 13, 90 - Math.abs(i - 2) * -3], [20 + i * 15, 124]], '#8a3a5a', 5); oval(c, 50, 101, 2.6, 2.6, '#f2c24a');
    turned(c, p, 0.8, () => {
        for (const s of [-1, 1]) { blob(c, [[50 + s * 14, 32], [50 + s * 25, 2], [50 + s * 40, 6], [50 + s * 32, 42]], '#5a4660'); blob(c, [[50 + s * 20, 32], [50 + s * 27, 10], [50 + s * 35, 12], [50 + s * 29, 38]], '#c08098'); }
        blob(c, [[50, 24], [70, 30], [77, 50], [68, 72], [50, 82], [32, 72], [23, 50], [30, 30]], grad(c, 26, 26, 76, 80, '#94809c', '#6a5670', '#3a2c44')); blob(c, [[50, 54], [64, 56], [68, 68], [58, 80], [42, 80], [32, 68], [36, 56]], '#a892ac'); blob(c, [[44, 56], [50, 49], [56, 56], [54, 62], [46, 62]], '#4a2c40'); oval(c, 47.4, 58.6, 1.6, 2, '#1a0c16'); oval(c, 52.6, 58.6, 1.6, 2, '#1a0c16');
        eyes(c, { ...p, m: { ...p.m, lid: p.m.lid * 0.72 } }, { x: 12, y: 46, r: 6.6, white: '#ffe9a0', iris: '#5a1c2a', brow: '#33243a', thick: 3 }); mouth(c, p, { y: 69, w: 11 }); for (const s of [-1, 1]) poly(c, [[50 + s * 4, 69], [50 + s * 8, 68.6], [50 + s * 6, 78]], '#ffffff');
        blob(c, [[24, 35], [28, 16], [46, 2], [72, -2], [88, 14 + Math.sin(p.t * 2) * 2], [90, 32], [80, 22], [72, 20], [76, 36], [50, 29]], grad(c, 24, 0, 86, 36, '#5a7ad0', '#3f5fa8', '#22356a')); for (const [x, y] of [[40, 18], [56, 10], [66, 22], [50, 23]]) for (let k = 0; k < 2; k++) line(c, [[x - 2.4 * Math.cos(k * 1.57), y - 2.4 * Math.sin(k * 1.57)], [x + 2.4 * Math.cos(k * 1.57), y + 2.4 * Math.sin(k * 1.57)]], '#ffe27a', 1.4); blob(c, [[22, 36], [50, 26], [78, 36], [76, 42], [50, 33], [24, 42]], '#f4f0e6'); oval(c, 90, 35, 5.4, 5.4, '#f4f0e6');
    });
} });
addFace('raid.rogal', { noise: 0.14, paint(c, p) { // croissants for horns
    blob(c, [[50, 84], [80, 84], [102, 96], [106, 124], [-6, 124], [-2, 96], [20, 84]], grad(c, 6, 84, 94, 120, '#8a6244', '#5a4030', '#2c1c14')); for (let i = 0; i < 11; i++) poly(c, [[2 + i * 9, 92], [12 + i * 9, 92], [7 + i * 9, 106]], i % 2 ? '#7a5a44' : '#4a3426');
    turned(c, p, 0.7, () => {
        blob(c, [[50, 32], [70, 36], [76, 56], [70, 76], [50, 87], [30, 76], [24, 56], [30, 36]], grad(c, 26, 34, 76, 84, '#e8ac80', '#c07c54', '#744028')); c.globalAlpha = 0.5; oval(c, 34, 62, 6, 4.6, '#c8482a'); oval(c, 66, 62, 6, 4.6, '#b03a22'); c.globalAlpha = 1; line(c, [[60, 38], [65, 48]], '#f4d0b0', 1.5);
        for (const s of [-1, 1]) for (let i = 5; i >= 0; i--) { const a = i / 5 * 2; oval(c, 50 + s * (25 + Math.sin(a) * 19), 30 - (1 - Math.cos(a)) * 17, 9 - i * 1.1, 8.4 - i * 1.05, i % 2 ? '#b8742c' : '#e0a552', s * 0.4); c.globalAlpha = 0.6; oval(c, 48 + s * (25 + Math.sin(a) * 19), 27 - (1 - Math.cos(a)) * 17, 3.4 - i * 0.4, 1.6, '#f8d48a'); c.globalAlpha = 1; }
        blob(c, [[24, 42], [28, 20], [42, 8], [50, 0], [58, 8], [72, 20], [76, 42], [50, 35]], grad(c, 26, 6, 76, 42, '#d8e0e8', '#98a4b0', '#4a545e')); line(c, [[24, 41], [50, 35], [76, 41]], '#f2c24a', 4.4); line(c, [[50, 2], [50, 35]], '#7a8692', 1.6);
        eyes(c, p, { x: 11, y: 52, r: 5, white: '#fff0c0', iris: '#8a2a10', brow: '#1c1214', thick: 5 }); blob(c, [[43, 62], [50, 53], [57, 62], [54, 67], [46, 67]], '#c87e58'); mouth(c, p, { y: 75, w: 11, teeth: '#f4ecd8' }); for (const s of [-1, 1]) { curve(c, [50 + s * 3, 69.4], [50 + s * 19, 67], [50 + s * 21, 92 + p.open * 3], '#1c1214', 4.2); oval(c, 50 + s * 21, 94 + p.open * 3, 2.6, 2.6, '#f2c24a'); } blob(c, [[44, 84 + p.open * 5], [56, 84 + p.open * 5], [51, 104 + p.open * 5]], '#1c1214');
    });
} });
addFace('raid.stove', { noise: 0.16, paint(c, p) { // the door is his mouth
    const glow = 0.5 + p.open * 0.5 + 0.06 * Math.sin(p.t * 13); for (const x of [26, 50, 74]) { poly(c, [[x - 7, -4], [x + 7, -4], [x + 7, 22], [x - 7, 22]], grad(c, x - 7, 0, x + 7, 0, '#6a7078', '#3c4048', '#1c1e24')); line(c, [[x - 8, 15], [x + 8, 15]], '#d8a843', 3); c.globalAlpha = 0.3; for (let k = 0; k < 3; k++) oval(c, x + Math.sin(p.t * 2 + k + x) * 4, 2 - ((p.t * 16 + k * 9) % 22), 5 + k, 4 + k, '#8a8484'); c.globalAlpha = 1; }
    turned(c, p, 0.4, () => {
        blob(c, [[8, 28], [50, 19], [92, 28], [98, 60], [94, 104], [82, 120], [18, 120], [6, 104], [2, 60]], grad(c, 6, 20, 94, 116, '#5c626c', '#34373f', '#15161b')); blob(c, [[4, 26], [50, 16], [96, 26], [94, 34], [50, 27], [6, 34]], '#6a7078'); for (const s of [-1, 1]) for (const y of [42, 98]) oval(c, 50 + s * 41, y, 2.2, 2.2, '#d8a843');
        eyes(c, p, { x: 20, y: 48, r: 8, lamp: '#ffb030', brow: '#d8a843', thick: 6 }); blob(c, [[17, 68], [50, 65], [83, 68], [84, 100 + p.open * 4], [50, 106 + p.open * 6], [16, 100 + p.open * 4]], '#160806', '#d8a843', 2.4); c.globalAlpha = glow; blob(c, [[21, 82 - p.open * 6], [50, 76 - p.open * 6], [79, 82 - p.open * 6], [79, 98 + p.open * 4], [50, 103 + p.open * 5], [21, 98 + p.open * 4]], grad(c, 0, 72, 0, 104, '#ffd860', '#ff7a1e', '#a02a08')); c.globalAlpha = 1;
        for (let i = 0; i < 7; i++) { const x = 22 + i * 9.3, f = Math.sin(p.t * 9 + i * 2) * 3; poly(c, [[x - 3.6, 102], [x + 3.6, 102], [x + f, 84 - p.open * 10]], i % 2 ? '#ffe890' : '#ffb030'); poly(c, [[x - 4.4, 67], [x + 4.4, 67], [x, 77]], '#c8c0b0'); }
    });
} });
addFace('raid.archimoth', { noise: 0.2, paint(c, p, color) { // eyes like lamps, a collar of fur, moth-eaten wings behind him
    for (const s of [-1, 1]) { const f = Math.sin(p.t * 1.3) * 2; blob(c, [[50 + s * 8, 70], [50 + s * 34, 14 + f], [50 + s * 62, 6 + f], [50 + s * 64, 70], [50 + s * 40, 110], [50 + s * 14, 104]], grad(c, 50, 10, 50 + s * 56, 90, '#7a6480', '#4a3a56', '#221a2c')); for (const [r, q] of [[12, '#d8a05a'], [9, '#2a1c2c'], [5.6, '#ff6a30'], [2.4, '#fff0b0']]) oval(c, 50 + s * 41, 36 + f, r * 0.8, r, q); oval(c, 50 + s * 34, 70, 3.4, 4.4, '#0a060c'); oval(c, 50 + s * 47, 60, 2.4, 3, '#0a060c'); }
    blob(c, [[50, 82], [76, 86], [92, 100], [96, 124], [4, 124], [8, 100], [24, 86]], '#2a2032'); for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) { const x = 14 + i * 6 + (r % 2) * 3; poly(c, [[x - 4.4, 84 + r * 8 + Math.abs(i - 6) * 1.4], [x + 4.4, 84 + r * 8 + Math.abs(i - 6) * 1.4], [x + Math.sin(p.t + i) * 0.7, 98 + r * 8 + Math.abs(i - 6) * 1.4]], (i + r) % 2 ? '#cbbfae' : '#7a6a88'); }
    turned(c, p, 0.8, () => {
        for (const s of [-1, 1]) { const w = Math.sin(p.t * 1.7) * 2; curve(c, [50 + s * 7, 28], [50 + s * 18, 2], [50 + s * 40, -2 + w], '#a07848', 2.2); for (let i = 1; i < 9; i++) { const u = i / 9, x = 50 + s * (7 + 33 * u), y = 28 - 46 * u + 17 * u * u + w * u; line(c, [[x, y], [x + s * 1.4, y + 13 * (1 - u * 0.6)]], '#c89a5a', 1.3); line(c, [[x, y], [x - s * 4, y - 8 * (1 - u * 0.5)]], '#8a6438', 1.1); } }
        blob(c, [[50, 20], [68, 26], [74, 46], [66, 68], [50, 80], [34, 68], [26, 46], [32, 26]], grad(c, 28, 22, 74, 78, '#8a7898', '#5a4a68', '#2a2036')); for (let i = 0; i < 3; i++) poly(c, [[41 + i * 7, 26], [46 + i * 7, 26], [43.5 + i * 7 + (i - 1) * 2, 10 - (i === 1 ? 5 : 0)]], '#d8a843');
        const lid = Math.max(0.1, p.m.lid * (1 - p.blink)); for (const s of [-1, 1]) { const x = 50 + s * 13; c.globalAlpha = 0.35; oval(c, x, 45, 15, 15 * lid, color); c.globalAlpha = 1; oval(c, x, 45, 10.4, 11.6 * lid, '#c8381c', s * 0.25); oval(c, x, 45, 8, 9 * lid, '#ff6a30', s * 0.25); for (let i = 0; i < 9; i++) oval(c, x + Math.cos(i * 2.4) * 5.2, 45 + Math.sin(i * 2.4) * 5.8 * lid, 1.3, 1.3 * lid, '#ffb070'); oval(c, x + p.look, 45, 2.6, 3 * lid, '#fff0b0'); line(c, [[x - s * 9, 34 - p.m.lift - p.m.brow * 1.4], [x + s * 10, 33 - p.m.lift + p.m.brow]], '#2a2036', 3.4); }
        const o = p.open * 7; blob(c, [[42, 62], [50, 60], [58, 62], [56, 71 + o], [50, 75 + o], [44, 71 + o]], '#1a0c14', '#cbbfae', 1.2); curve(c, [50, 64], [50 + Math.sin(p.t * 2) * 2, 78 + o], [44, 79 + o], '#d8a05a', 2.2); for (const s of [-1, 1]) curve(c, [50 + s * 8, 62], [50 + s * 15, 68 + o * 0.5], [50 + s * 7, 77 + o], '#cbbfae', 2.4);
    }); for (let i = 0; i < 8; i++) { c.globalAlpha = 0.45; oval(c, (i * 37 + Math.sin(p.t + i) * 6 + 100) % 100, (i * 29 + p.t * 7) % 116, 1.1, 1.1, '#e8dcc8'); } c.globalAlpha = 1;
} });
