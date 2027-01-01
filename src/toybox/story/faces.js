/**
 * The faces and voices of the Toybox's story for the comms panel: painters for ui/portraits.js, in its space of 100 × 116. `p` is the
 * moment: { t, open (the mouth), m (mood: brow, lift, lid, smile), blink, dx, dy (the turn), look }. The keys are those of cast.js.
 */
import { addVoice } from '../../audio.js';
import { addFace, brush } from '../../ui/portraits.js';

const { blob, poly, line, curve, oval, grad } = brush;
const SIDES = [-1, 1];
/** Two eyes that blink, look about and take the mood; lamp: they shine instead of having a white; ring: tired shadows below. */
function eyes(c, p, { x = 11, y = 48, r = 5, iris = '#2a2020', white = '#f6f2e8', lamp = null, brow = '#2a1c18', thick = 2.6, ring = 0.3, at = 50 } = {}) {
    const lid = Math.max(0.06, p.m.lid * (1 - p.blink));
    for (const s of SIDES) {
        const cx = at + s * x, inner = y - r - 2.4 - p.m.lift - p.m.brow, outer = y - r - 2 - p.m.lift + p.m.brow * 0.4;
        if (ring) { c.globalAlpha = ring; oval(c, cx, y + r * 0.55, r * 1.15, r * 0.95, '#5a2a5a'); c.globalAlpha = 1; } // nobody here has slept
        if (lamp) { c.globalAlpha = 0.35; oval(c, cx, y, r * 1.7, r * 1.7 * lid, lamp); c.globalAlpha = 1; }
        oval(c, cx, y, r, r * lid, lamp ?? white);
        oval(c, cx + p.look * 1.4 + p.dx * 0.3, y, r * 0.5, r * 0.52 * Math.min(1, lid * 1.2), lamp ? '#fff6d8' : iris);
        if (!lamp) oval(c, cx + p.look - 1, y - r * 0.28, r * 0.19, r * 0.19 * lid, '#ffffff');
        if (brow) line(c, [[cx - s * r * 0.9, inner], [cx + s * r * 1.15, outer]], brow, thick);
    }
}
function mouth(c, p, { y = 70, w = 9, dark = '#3a0f14', lip = '#6a2a28', teeth = null, at = 50 } = {}) {
    const up = p.m.smile * 2, o = p.open * 8;
    blob(c, [[at - w, y - up], [at, y - 0.6], [at + w, y - up], [at + w * 0.7, y + o * 0.8 + 0.6], [at, y + o + 1.2 + up * 0.3], [at - w * 0.7, y + o * 0.8 + 0.6]], dark, lip, 1.4);
    if (teeth) for (let i = -2; i <= 2; i++) poly(c, [[at + i * w * 0.32 - 1.6, y - up * 0.3], [at + i * w * 0.32 + 1.6, y - up * 0.3], [at + i * w * 0.32, y + 1.4 + o * 0.45]], teeth);
}
const turned = (c, p, k, draw) => { c.save(); c.translate(p.dx * k, p.dy * k); c.rotate(p.dx * 0.008); draw(); c.restore(); };
const shine = (c, pts, a = 0.4) => { c.globalAlpha = a; blob(c, pts, '#ffffff'); c.globalAlpha = 1; };
/** A rounded box, for whoever is made of sheet metal or plastic. */
function plate(c, x, y, w, h, r, fill, edge = null) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = 1.6; c.stroke(); } }
const chest = (c, top, mid, low) => blob(c, [[50, 84], [76, 88], [96, 100], [102, 124], [-2, 124], [4, 100], [24, 88]], grad(c, 8, 86, 92, 120, top, mid, low));
const face = (key, voice, paint, noise = 0.05) => { addFace(`story.${key}`, { noise, paint }); addVoice(`story.${key}`, voice); };
// voice: [pitch in Hz, how much it wanders, first and second formant] (audio.js VOICES)

face('teddy', [118, 0.12, 480, 1050], (c, p) => { // oatmeal-coloured, one ear resewn, a nightcap: he is on duty, after all
    chest(c, '#e6c89a', '#cfa870', '#8a6a42'); blob(c, [[32, 88], [50, 95], [68, 88], [70, 96], [50, 104], [30, 96]], '#4a78b8'); poly(c, [[46, 98], [54, 98], [58, 118], [42, 118]], '#3a649c');
    turned(c, p, 0.8, () => {
        for (const s of SIDES) { oval(c, 50 + s * 25, 27, 11.5, 11.5, s < 0 ? '#d8b27c' : '#c89e66'); oval(c, 50 + s * 25, 28, 6.6, 6.6, '#f0dcb8'); }
        for (let i = 0; i < 4; i++) line(c, [[66 + i * 3, 35 - i * 1.4], [68.6 + i * 3, 31 - i * 1.4]], '#8a4a3a', 1);
        blob(c, [[50, 20], [72, 27], [79, 50], [70, 72], [50, 81], [30, 72], [21, 50], [28, 27]], grad(c, 24, 22, 76, 80, '#f0d4a4', '#dcb67e', '#a07c4e'));
        c.globalAlpha = 0.35; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 9 + (i * 7) % 20; curve(c, [50 + Math.cos(a) * r, 48 + Math.sin(a) * r], [52 + Math.cos(a) * r, 46 + Math.sin(a) * r], [53 + Math.cos(a) * r, 49 + Math.sin(a) * r], '#a07c4e', 0.8); } c.globalAlpha = 1;
        oval(c, 50, 63, 14, 11.5, '#f8e6c8'); blob(c, [[43, 57], [50, 55], [57, 57], [54, 62], [50, 64], [46, 62]], '#4a2c20'); line(c, [[50, 63], [50, 67]], '#4a2c20', 1.4); eyes(c, p, { x: 12, y: 46, r: 4.6, white: '#3a2416', iris: '#100a08', brow: '#8a6a42', ring: 0.18 }); mouth(c, p, { y: 68.5, w: 6.4, lip: '#4a2c20' });
        blob(c, [[25, 31], [33, 14], [52, 6], [76, 8], [92, 26 + Math.sin(p.t * 1.7) * 2], [92, 38], [82, 27], [72, 24], [74, 32], [50, 25]], grad(c, 24, 4, 88, 36, '#7a9ad8', '#4a70b4', '#2c4a80')); blob(c, [[22, 34], [50, 22], [78, 34], [76, 40], [50, 29], [24, 40]], '#f8f4ea'); oval(c, 92, 41 + Math.sin(p.t * 1.7) * 2, 5.4, 5.4, '#f8f4ea');
    });
});
/** The dancer: porcelain, her hair in a knot. In the dark: nothing but her outline and the light in her eyes. */
const dancer = dark => (c, p) => {
    if (dark) { const g = c.createRadialGradient(50, 40, 6, 50, 50, 70); g.addColorStop(0, '#4a3a78'); g.addColorStop(1, '#0c0818'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); }
    const skin = dark ? ['#1a1230', '#140e26', '#0c0818'] : ['#fff4ee', '#f8dcd4', '#d8a8a8'], hair = dark ? '#0c0818' : '#5a3426';
    poly(c, [[45, 70], [55, 70], [57, 92], [43, 92]], skin[1]); blob(c, [[50, 87], [66, 89], [76, 96], [80, 104], [20, 104], [24, 96], [34, 89]], grad(c, 24, 88, 76, 104, ...skin));
    blob(c, [[30, 101], [50, 107], [70, 101], [76, 124], [24, 124]], dark ? '#160e2a' : '#f07aa8'); for (let i = 0; i < 9; i++) oval(c, 12 + i * 9.6, 118 + Math.sin(i * 2 + p.t) * 1.2, 9, 5.4, dark ? '#120b22' : i % 2 ? '#ffd6e6' : '#ffc0d8');
    turned(c, p, 0.8, () => {
        oval(c, 50, 13, 10.5, 9.5, hair); blob(c, [[50, 18], [68, 24], [74, 42], [70, 58], [30, 58], [26, 42], [32, 24]], hair);
        blob(c, [[50, 27], [65, 32], [70, 47], [64, 65], [50, 76], [36, 65], [30, 47], [35, 32]], grad(c, 32, 30, 70, 74, ...skin)); blob(c, [[29, 44], [33, 26], [50, 19], [67, 26], [71, 44], [62, 32], [50, 29], [38, 32]], hair);
        if (dark) { const lid = Math.max(0.06, p.m.lid * (1 - p.blink)); for (const s of SIDES) { c.globalAlpha = 0.3; oval(c, 50 + s * 9.6, 49, 6.4, 6.4 * lid, '#c9b0ff'); c.globalAlpha = 1; oval(c, 50 + s * 9.6 + p.look, 49, 2.2, 2.4 * lid, '#efe6ff'); } curve(c, [30, 40], [27, 56], [40, 72], '#6a58a0', 0.9); return; }
        for (let i = -3; i <= 3; i++) { poly(c, [[50 + i * 5 - 2.2, 25.4 + i * i * 0.5], [50 + i * 5 + 2.2, 25.4 + i * i * 0.5], [50 + i * 5, 17 + i * i * 0.9 - (i ? 0 : 3)]], '#f2c84a'); } oval(c, 50, 23, 1.7, 1.7, '#ff7aa8');
        c.globalAlpha = 0.55; oval(c, 37.5, 59, 5.4, 4, '#ff8aa4'); oval(c, 62.5, 59, 5.4, 4, '#f07a98'); c.globalAlpha = 1; eyes(c, p, { x: 9.6, y: 49, r: 4.5, iris: '#4a6ac0', brow: '#6a4030', thick: 1.7, ring: 0.14 }); for (const s of SIDES) for (const k of [0, 1, 2]) line(c, [[50 + s * (12 + k * 1.4), 46.4 + k * 0.9], [50 + s * (14.4 + k * 1.6), 44.4 + k * 0.9]], '#3a2420', 0.9);
        curve(c, [50, 53], [48.4, 58], [51, 59], '#d8a0a0', 1); mouth(c, p, { y: 66, w: 5, dark: '#8a2040', lip: '#d8385f' });
        curve(c, [62, 33], [59, 38], [63, 43], '#c8a0a0', 0.8); curve(c, [63, 43], [60, 46], [62, 49], '#c8a0a0', 0.6); // a crack in the glaze: sixty years
    });
};
face('lady', [214, 0.08, 520, 1750], dancer(true), 0.22);
face('capo', [232, 0.12, 560, 1950], dancer(false));
face('grandpa', [98, 0.09, 500, 1100], (c, p) => { // as he drew himself in the corner of a plan: ink on squared paper
    c.fillStyle = '#f2e8d0'; c.fillRect(-4, -4, 108, 124); c.globalAlpha = 0.35; for (let i = 0; i < 14; i++) { line(c, [[i * 8, -4], [i * 8, 120]], '#8ab0d0', 0.6); line(c, [[-4, i * 9], [104, i * 9]], '#8ab0d0', 0.6); } c.globalAlpha = 1;
    const ink = '#2c3a5a'; blob(c, [[50, 88], [74, 91], [94, 104], [98, 124], [2, 124], [6, 104], [26, 91]], '#a8bcd4', ink, 1.6); poly(c, [[36, 90], [44, 90], [46, 124], [34, 124]], '#7a94b8'); poly(c, [[56, 90], [64, 90], [66, 124], [54, 124]], '#7a94b8');
    turned(c, p, 0.6, () => {
        for (const s of SIDES) { oval(c, 50 + s * 23, 53, 4.6, 7, '#f0d4b8'); for (let i = 0; i < 4; i++) oval(c, 50 + s * (22 + i), 41 - i * 3.4, 5.2, 4.8, '#ffffff'); }
        blob(c, [[50, 21], [66, 26], [73, 44], [69, 64], [58, 78], [42, 78], [31, 64], [27, 44], [34, 26]], grad(c, 30, 24, 72, 78, '#fbe4cc', '#f0cdac', '#d4a684'), ink, 1.4); for (const y of [32, 36]) curve(c, [40, y], [50, y - 2], [60, y], '#b88a6a', 0.9);
        eyes(c, p, { x: 10, y: 48, r: 4, iris: '#3a6a9a', brow: '#ffffff', thick: 4, ring: 0.1 }); for (const s of SIDES) { c.beginPath(); c.arc(50 + s * 10, 48, 8, 0, 7); c.strokeStyle = ink; c.lineWidth = 1.4; c.stroke(); } line(c, [[48, 47], [52, 47]], ink, 1.4); oval(c, 50, 58, 4.6, 4, '#e8a88a'); mouth(c, p, { y: 70, w: 7 });
        blob(c, [[50, 63], [62, 62], [71, 68 - p.m.smile], [62, 71 + p.open], [50, 67.5], [38, 71 + p.open], [29, 68 - p.m.smile], [38, 62]], '#ffffff', '#b8c0cc', 0.8);
        line(c, [[71, 38], [84, 30]], '#f0b840', 3); poly(c, [[84, 32], [83, 28], [89, 28]], ink); // a pencil behind his ear
    });
}, 0.02);
face('jack', [190, 0.4, 720, 1500], (c, p) => {
    for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(50 + Math.sin(p.t * 3 + i) * 2, 116 - i * 7, 18, 5, 0, 0, 7); c.strokeStyle = i % 2 ? '#d8dee6' : '#98a2ae'; c.lineWidth = 3.4; c.stroke(); } for (let i = 0; i < 9; i++) blob(c, [[50, 80], [50 + (i - 4) * 9, 88], [50 + (i - 4) * 11, 100 - Math.abs(i - 4)], [50 + (i - 4) * 6, 94]], i % 2 ? '#ffd23a' : '#4a9ae8');
    turned(c, p, 1.2, () => {
        blob(c, [[50, 24], [70, 30], [77, 50], [68, 74], [50, 83], [32, 74], [23, 50], [30, 30]], grad(c, 26, 26, 76, 80, '#fffaf4', '#f4e4da', '#c8a89c')); for (const s of SIDES) { oval(c, 50 + s * 18, 61, 6.4, 5.6, '#ff6a5a'); poly(c, [[50 + s * 11 - 3, 45], [50 + s * 11 + 3, 45], [50 + s * 11, 33]], '#4a9ae8'); poly(c, [[50 + s * 11 - 3, 50], [50 + s * 11 + 3, 50], [50 + s * 11, 60]], '#4a9ae8'); }
        eyes(c, p, { x: 11, y: 48, r: 5.4, iris: '#1a5a3a', brow: '#c82a2a' }); oval(c, 50, 58, 6, 5.6, '#e82a2a'); shine(c, [[46, 54], [49, 54], [48, 57], [46, 57]], 0.7); mouth(c, p, { y: 70, w: 13, teeth: '#ffffff', lip: '#e02a2a' });
        for (const s of SIDES) { const w = Math.sin(p.t * 4 + s) * 3; blob(c, [[50, 28], [50 + s * 20, 32], [50 + s * 38, 22 + w], [50 + s * 44, 38 + w], [50 + s * 36, 14 + w], [50 + s * 18, 2], [50, 8]], s < 0 ? '#e83a3a' : '#3a8ae0'); oval(c, 50 + s * 44, 40 + w, 4.6, 4.6, '#ffd23a'); }
    });
});
face('pleco', [72, 0.06, 380, 760], (c, p) => { // seen through the glass he is cleaning
    c.fillStyle = '#0f3a3a'; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 7; i++) { c.globalAlpha = 0.4; oval(c, (i * 31) % 100, 116 - ((p.t * 12 + i * 23) % 124), 2 + i % 3, 2 + i % 3, '#c8fff0'); } c.globalAlpha = 1;
    for (const s of SIDES) blob(c, [[50 + s * 20, 70], [50 + s * 52, 58 + Math.sin(p.t * 2) * 3], [50 + s * 56, 88], [50 + s * 22, 92]], '#5a4a2a');
    turned(c, p, 0.8, () => {
        blob(c, [[50, 18], [72, 26], [82, 52], [76, 84], [50, 98], [24, 84], [18, 52], [28, 26]], grad(c, 20, 20, 80, 96, '#a08a50', '#6e5c34', '#3a3018')); for (let i = 0; i < 22; i++) oval(c, 50 + Math.cos(i * 2.4) * (8 + i), 44 + Math.sin(i * 2.4) * (6 + i * 0.9), 2.2, 1.6, i % 2 ? '#4a3c1e' : '#c0a868');
        eyes(c, p, { x: 20, y: 40, r: 6, white: '#ffe89a', iris: '#201808', brow: '#3a3018', thick: 3.4 }); for (const s of SIDES) for (const k of [0, 1]) curve(c, [50 + s * (16 + k * 5), 76], [50 + s * (30 + k * 6), 78], [50 + s * (28 + k * 8), 92 + Math.sin(p.t * 3 + k) * 3], '#8a7440', 2);
        oval(c, 50, 74, 17, 12 + p.open * 2, '#e8b8a0'); oval(c, 50, 74, 12, 7.4 + p.open * 3, '#b86a60'); oval(c, 50, 74, 7, 2 + p.open * 5, '#4a1418'); for (let i = 0; i < 12; i++) oval(c, 50 + Math.cos(i * 0.524) * 9.6, 74 + Math.sin(i * 0.524) * (5.4 + p.open * 2.6), 0.9, 0.9, '#fff0e0');
    });
}, 0.08);
face('crusher', [66, 0.05, 420, 900], (c, p) => {
    for (const s of SIDES) { plate(c, s < 0 ? -4 : 78, 58, 26, 62, 8, '#2a2c30'); for (let i = 0; i < 6; i++) plate(c, s < 0 ? -2 : 80, 60 + ((i * 11 + p.t * 14) % 62), 22, 5, 2, '#4a4e56'); }
    turned(c, p, 0.4, () => {
        plate(c, 18, 60, 64, 56, 8, grad(c, 18, 60, 82, 116, '#7a8a4a', '#5a6a32', '#343f1c')); plate(c, 22, 18, 56, 48, 16, grad(c, 22, 18, 78, 66, '#94a45a', '#6e7e3e', '#3e4a20'), '#2e3818'); for (const x of [28, 72]) for (const y of [26, 58]) oval(c, x, y, 1.8, 1.8, '#c8d08a');
        eyes(c, p, { x: 13, y: 40, r: 7, lamp: '#ffb040', brow: '#2e3818', thick: 5, ring: 0 }); plate(c, 43, 50, 14, 22, 4, '#3a4420'); oval(c, 50, 74, 11, 10, '#4a5628'); oval(c, 50, 74, 7, 4 + p.open * 5, '#120f0c'); plate(c, 28, 92, 44, 12, 3, '#2e3818'); for (let i = 0; i < 6; i++) plate(c, 31 + i * 6.6, 93, 4, 4 + p.open * 5, 1, '#c8d08a'); line(c, [[70, 20], [76 + Math.sin(p.t * 9) * 2, -6]], '#c0c4c8', 1.6); oval(c, 76 + Math.sin(p.t * 9) * 2, -4, 2.6, 2.6, '#ff4a3a');
    });
}, 0.14);
face('digger', [84, 0.14, 560, 980], (c, p) => {
    line(c, [[88, 120], [94, 46], [70, 6]], '#e0a01a', 9); blob(c, [[70, -2], [48, -2], [40, 14 + p.open * 3], [58, 20], [74, 14]], '#5a5e66'); for (let i = 0; i < 4; i++) poly(c, [[42 + i * 6, 14 + p.open * 3], [47 + i * 6, 15 + p.open * 3], [43 + i * 6, 22 + p.open * 4]], '#c8ccd2');
    turned(c, p, 0.5, () => {
        plate(c, 14, 24, 66, 82, 10, grad(c, 14, 24, 80, 104, '#ffd84a', '#f0b020', '#a06c0c'), '#6a4808'); plate(c, 21, 31, 52, 34, 6, '#9fd8f0', '#6a4808'); shine(c, [[26, 34], [36, 34], [30, 60], [24, 60]]); eyes(c, p, { x: 11, y: 47, r: 6.4, iris: '#3a2408', brow: '#6a4808', thick: 4, at: 47 });
        plate(c, 24, 72, 46, 16 + p.open * 6, 4, '#2a2018', '#6a4808'); for (let i = 0; i < 5; i++) line(c, [[29 + i * 9, 74], [29 + i * 9, 86 + p.open * 6]], '#8a8e96', 2.4); for (let i = 0; i < 6; i++) poly(c, [[14 + i * 12, 98], [20 + i * 12, 98], [14 + i * 12, 106], [8 + i * 12, 106]], '#2a2018');
    });
});
face('quack', [250, 0.3, 780, 2000], (c, p) => {
    chest(c, '#3a5a9a', '#28407a', '#14234a'); for (let i = 0; i < 3; i++) for (const s of SIDES) oval(c, 50 + s * 9, 94 + i * 9, 2.4, 2.4, '#f2c84a'); for (const s of SIDES) { oval(c, 50 + s * 34, 94, 12, 5, '#f2c84a'); for (let i = -2; i <= 2; i++) line(c, [[50 + s * 34 + i * 4.4, 96], [50 + s * 34 + i * 4.8, 104]], '#d8a030', 2); }
    turned(c, p, 0.9, () => {
        blob(c, [[50, 24], [72, 30], [80, 52], [72, 76], [50, 86], [28, 76], [20, 52], [28, 30]], grad(c, 22, 26, 78, 84, '#fff07a', '#ffd52a', '#d89a10')); shine(c, [[30, 40], [40, 34], [38, 48], [30, 54]], 0.5); eyes(c, p, { x: 14, y: 49, r: 6, iris: '#1a1a20', brow: '#a06c0c', thick: 3.4 });
        const o = p.open * 9; blob(c, [[30, 67 + o], [50, 65 + o], [70, 67 + o], [62, 77 + o], [50, 80 + o], [38, 77 + o]], '#d8580c'); blob(c, [[26, 65 - p.m.smile], [40, 58], [50, 56], [60, 58], [74, 65 - p.m.smile], [62, 70], [50, 71.5], [38, 70]], '#ff8a24', '#c85a0c', 1); for (const x of [46, 54]) oval(c, x, 61, 1.2, 0.9, '#a03c04');
        blob(c, [[14, 33], [24, 16], [50, 2], [76, 16], [86, 33], [70, 28], [50, 26], [30, 28]], grad(c, 16, 4, 84, 34, '#3a5a9a', '#22366a', '#101c3c')); line(c, [[17, 32], [34, 27.4], [50, 26], [66, 27.4], [83, 32]], '#f2c84a', 3); curve(c, [50, 14], [46, 18], [50, 23], '#f2c84a', 2); line(c, [[46, 17], [54, 17]], '#f2c84a', 1.6);
    });
});
face('driller', [150, 0.2, 640, 2200], (c, p) => {
    const spin = p.t * 14; plate(c, 34, 72, 32, 52, 8, grad(c, 34, 72, 66, 120, '#3a4048', '#24282e', '#121418')); plate(c, 26, 104, 48, 18, 5, '#1a90c8', '#0c4a68');
    turned(c, p, 0.7, () => {
        blob(c, [[12, 34], [24, 22], [70, 22], [80, 32], [80, 66], [70, 78], [24, 78], [12, 66]], grad(c, 12, 22, 80, 78, '#4ac0f0', '#1a90c8', '#0c5478')); for (let i = 0; i < 5; i++) line(c, [[16, 40 + i * 5], [26, 40 + i * 5]], '#0c4a68', 2); eyes(c, p, { x: 11, y: 44, r: 6.4, white: '#fff2c0', iris: '#a02a10', brow: '#0c3a50', thick: 4 }); mouth(c, p, { y: 64, w: 12, teeth: '#e8ecf0' });
        plate(c, 80, 40, 10, 20, 3, '#6a727c'); poly(c, [[90, 43], [112, 50], [90, 57]], '#c8d0d8'); for (let i = 0; i < 4; i++) { const x = 91 + ((i * 5 + spin) % 18); line(c, [[x, 44 + (x - 91) * 0.3], [x + 3, 56 - (x - 91) * 0.3]], '#7a848e', 1.4); }
    });
}, 0.12);
face('fennec', [210, 0.2, 620, 1700], (c, p) => { // two ears that never rest, and a steel collar
    chest(c, '#8a929c', '#5c646e', '#2e343c'); for (const x of [20, 40, 60, 80]) oval(c, x, 104, 2.4, 2.4, '#c8d0d8');
    turned(c, p, 0.8, () => {
        for (const s of SIDES) { const w = Math.sin(p.t * 3 + s) * 3 + p.open * 4; blob(c, [[50 + s * 14, 40], [50 + s * (20 + w * 0.3), 14], [50 + s * (40 + w), -6], [50 + s * (44 + w * 0.6), 18], [50 + s * 31, 44]], '#e0a860', '#8a5a2a', 1.6); blob(c, [[50 + s * 21, 36], [50 + s * (25 + w * 0.3), 17], [50 + s * (38 + w), 2], [50 + s * (39 + w * 0.6), 20], [50 + s * 30, 38]], '#f0a8a0'); }
        blob(c, [[50, 30], [72, 36], [80, 52], [66, 70], [50, 82], [34, 70], [20, 52], [28, 36]], grad(c, 22, 30, 78, 82, '#f8dca4', '#e8b870', '#b07c3c')); blob(c, [[50, 58], [62, 64], [56, 76], [50, 80], [44, 76], [38, 64]], '#fff4dc');
        eyes(c, p, { x: 14, y: 50, r: 6, lamp: '#ffd23a', brow: '#7a4a20', ring: 0.45 }); mouth(c, p, { y: 73, w: 7 }); oval(c, 50, 66, 4, 3, '#2a1810');
    });
});
face('midday', [205, 0.12, 640, 1750], (c, p) => { // hair like ripe corn, a wreath of poppies, and the heat that shimmers round her
    for (const s of SIDES) blob(c, [[50 + s * 6, 20], [50 + s * 30, 24], [50 + s * 40, 58], [50 + s * 38, 118], [50 + s * 12, 118]], grad(c, 20, 20, 80, 118, '#ffe08a', '#e8b440', '#b87c20')); chest(c, '#fffaf0', '#f0e4cc', '#c8b48c'); line(c, [[30, 96], [50, 108], [70, 96]], '#c8342a', 4);
    turned(c, p, 0.8, () => {
        blob(c, [[50, 24], [70, 32], [74, 54], [64, 76], [50, 84], [36, 76], [26, 54], [30, 32]], grad(c, 26, 26, 74, 84, '#ffe8cc', '#f8c89c', '#d89468')); for (const s of SIDES) { c.globalAlpha = 0.45; oval(c, 50 + s * 15, 62, 6, 4, '#ff7a50'); c.globalAlpha = 1; } eyes(c, p, { x: 11, y: 50, r: 5.4, iris: '#c86a10', brow: '#b07a20', thick: 3 }); mouth(c, p, { y: 70, w: 8, lip: '#c84a3a' });
        for (let i = 0; i < 9; i++) { const a = -1.35 + i * 0.3375, x = 50 + Math.sin(a) * 27, y = 40 - Math.cos(a) * 19; line(c, [[x, y], [x + Math.sin(a) * 13, y - Math.cos(a) * 13 + Math.sin(p.t * 2 + i)]], '#e0b04a', 2.6); oval(c, x, y, i % 2 ? 4.4 : 5.6, i % 2 ? 4.4 : 5, i % 2 ? '#4a72d8' : '#e03a2a'); oval(c, x, y, 1.5, 1.5, '#2a1410'); }
    });
});
face('bison', [58, 0.08, 480, 820], (c, p) => {
    turned(c, p, 0.4, () => {
        plate(c, 14, 12, 72, 60, 8, grad(c, 14, 12, 86, 72, '#e84a34', '#b82a20', '#641410'), '#4a0e0a'); plate(c, 22, 18, 56, 26, 5, '#a8dcf0', '#4a0e0a'); shine(c, [[27, 20], [40, 20], [34, 41], [25, 41]]); eyes(c, p, { x: 14, y: 32, r: 7, iris: '#3a1408', brow: '#4a0e0a', thick: 5 });
        for (const s of SIDES) { curve(c, [50 + s * 36, 22], [50 + s * 54, 16], [50 + s * 50, -4], '#f0e0c0', 7); oval(c, 50 + s * 32, 58, 6, 6, '#ffe9a0'); } oval(c, 44, 56, 2.6, 2, '#2a0806'); oval(c, 56, 56, 2.6, 2, '#2a0806');
        for (let i = 0; i < 3; i++) { c.globalAlpha = 0.35; oval(c, 40 + i * 10, 52 - ((p.t * 14 + i * 8) % 20), 4, 3, '#ffffff'); } c.globalAlpha = 1;
    });
    c.fillStyle = '#1c1210'; c.fillRect(-4, 74, 108, 46); for (let i = 0; i < 7; i++) { const a = p.t * 3 + i * 0.9, y = 96 + Math.sin(a) * 17; plate(c, 0, y - 2.4, 100, 4.8, 2, Math.cos(a) > 0 ? '#f2c040' : '#9a6c14'); } for (let i = 0; i < 9; i++) poly(c, [[i * 12, 116], [i * 12 + 9, 116], [i * 12 + 4, 100 - p.open * 8]], '#d8dce0');
});
face('mixer', [175, 0.35, 700, 1900], (c, p) => {
    const w = p.t * 9; for (const s of SIDES) { line(c, [[50 + s * 13, 72], [50 + s * 13, 88]], '#c8d0d8', 3); for (const k of [-1, 0, 1]) curve(c, [50 + s * 13, 86], [50 + s * 13 + Math.sin(w + k * 2) * 12, 104], [50 + s * 13, 118], k ? '#e8eef4' : '#98a4b0', 2.2); }
    turned(c, p, 1, () => {
        blob(c, [[10, 44], [22, 24], [62, 18], [90, 30], [94, 52], [84, 70], [50, 78], [18, 70]], grad(c, 14, 20, 90, 76, '#ffe6e0', '#ff9a94', '#c04a50')); plate(c, 14, 54, 74, 6, 3, '#e8eef4'); blob(c, [[34, 24], [40, 4], [62, 2], [68, 20]], '#c04a50'); shine(c, [[24, 32], [50, 24], [48, 30], [26, 40]], 0.5); eyes(c, p, { x: 13, y: 42, r: 7, iris: '#6a1420', brow: '#8a2a34', thick: 3.6 }); mouth(c, p, { y: 65, w: 14 });
        for (let i = 0; i < 6; i++) oval(c, (i * 19 + p.t * 40) % 104, 88 + Math.sin(i * 3 + p.t * 5) * 22, 2.2, 1.6, '#fff8f0');
    });
});
face('queen', [280, 0.18, 620, 2400], (c, p) => {
    for (const s of SIDES) { const f = Math.sin(p.t * 40) * 3; c.globalAlpha = 0.45; blob(c, [[50 + s * 10, 84], [50 + s * 40, 50 + f], [50 + s * 62, 58 + f], [50 + s * 48, 92]], '#d8f0ff'); c.globalAlpha = 1; } chest(c, '#ffd23a', '#e8a81a', '#8a5a08'); for (const y of [98, 110]) line(c, [[8, y + 5], [50, y], [92, y + 5]], '#2a1a08', 5);
    turned(c, p, 0.9, () => {
        for (const s of SIDES) { curve(c, [50 + s * 8, 26], [50 + s * 14, 4], [50 + s * 30, 2 + Math.sin(p.t * 3 + s) * 2], '#2a1a08', 2.2); oval(c, 50 + s * 30, 2 + Math.sin(p.t * 3 + s) * 2, 3, 3, '#2a1a08'); }
        blob(c, [[50, 22], [70, 28], [76, 46], [66, 70], [50, 82], [34, 70], [24, 46], [30, 28]], grad(c, 26, 24, 74, 80, '#ffe27a', '#f4b82a', '#a8700c')); const lid = Math.max(0.1, p.m.lid * (1 - p.blink)); for (const s of SIDES) { blob(c, [[50 + s * 7, 44], [50 + s * 16, 45 - 12 * lid], [50 + s * 27, 42], [50 + s * 24, 45 + 10 * lid], [50 + s * 12, 45 + 9 * lid]], '#3a0e20'); oval(c, 50 + s * 15 + p.look, 43, 2.6, 3 * lid, '#ff9ac0'); line(c, [[50 + s * 6, 34 - p.m.brow * 1.6], [50 + s * 25, 31 + p.m.brow]], '#2a1a08', 2.4); }
        mouth(c, p, { y: 66, w: 8, lip: '#c02a4a' }); for (const s of SIDES) curve(c, [50 + s * 8, 70], [50 + s * 14, 76], [50 + s * 4, 80 + p.open * 3], '#5a3408', 2.4); for (let i = -2; i <= 2; i++) { poly(c, [[50 + i * 7 - 4, 25], [50 + i * 7 + 4, 25], [50 + i * 7.6, 9 + Math.abs(i) * 3]], '#fff0b0'); oval(c, 50 + i * 7.6, 9 + Math.abs(i) * 3, 1.8, 1.8, '#ff5a8a'); }
    });
});
face('magpie', [300, 0.4, 850, 2600], (c, p) => {
    chest(c, '#2a3a5a', '#141c30', '#080c16'); blob(c, [[34, 88], [50, 84], [66, 88], [70, 124], [30, 124]], '#f4f6fa');
    turned(c, p, 1.4, () => {
        blob(c, [[46, 18], [66, 24], [74, 44], [68, 70], [48, 84], [26, 72], [20, 48], [28, 26]], grad(c, 22, 20, 72, 80, '#3a5a8a', '#1a2438', '#0a0e18')); c.globalAlpha = 0.5; curve(c, [30, 30], [44, 20], [60, 26], '#6a9ae0', 3); c.globalAlpha = 1;
        eyes(c, p, { x: 14, y: 44, r: 6, white: '#fff6d8', iris: '#0a0a10', brow: '#0a0e18', thick: 3.4, at: 46 }); const o = p.open * 10; poly(c, [[36, 58 + o * 0.3], [58, 58 + o * 0.3], [44, 76 + o]], '#2a2c34'); poly(c, [[32, 54], [60, 54], [42, 84 - o * 0.4]], '#4a4e5a'); line(c, [[36, 57], [44, 78 - o * 0.4]], '#8a90a0', 1);
        for (const [x, y, k] of [[22, 88, '#ffd23a'], [38, 95, '#ff7ab0'], [55, 96, '#7ae0ff'], [70, 90, '#ffd23a']]) { oval(c, x, y, 4.4, 4.4, k); shine(c, [[x - 2, y - 2], [x, y - 3], [x, y], [x - 2, y]], 0.5 + 0.5 * Math.sin(p.t * 4 + x)); }
    });
});
face('saucer', [360, 0.05, 420, 2900], (c, p) => {
    c.fillStyle = '#061420'; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 16; i++) oval(c, (i * 37) % 100, (i * 53) % 116, 0.8, 0.8, '#c8e8ff');
    turned(c, p, 1, () => {
        const y = Math.sin(p.t * 1.6) * 3; c.save(); c.translate(0, y); c.globalAlpha = 0.25; poly(c, [[36, 74], [64, 74], [88, 124], [12, 124]], '#8affc8'); c.globalAlpha = 1; blob(c, [[50, 12], [74, 24], [80, 52], [20, 52], [26, 24]], grad(c, 24, 14, 76, 52, '#d8fff0', '#8ae8d0', '#3a9a8a')); blob(c, [[50, 20], [62, 28], [64, 48], [36, 48], [38, 28]], '#5ac878'); const lid = Math.max(0.1, p.m.lid * (1 - p.blink));
        for (const [x, yy, r] of [[43, 38, 4.4], [50, 30, 5], [57, 38, 4.4]]) { oval(c, x, yy, r, r * lid, '#ffffff'); oval(c, x + p.look, yy, r * 0.45, r * 0.5 * lid, '#0a2a1a'); } blob(c, [[-2, 60], [22, 48], [50, 45], [78, 48], [102, 60], [78, 74], [50, 78], [22, 74]], grad(c, 0, 46, 100, 78, '#e8eef6', '#98a8bc', '#4a5a70'));
        for (let i = 0; i < 9; i++) { const on = p.open > 0.2 ? (i + Math.floor(p.t * 12)) % 3 === 0 : (i + Math.floor(p.t * 3)) % 3 === 0; oval(c, 10 + i * 10, 62 + Math.sin(i / 8 * Math.PI) * 5, 3, 3, on ? ['#ff7ab0', '#ffe05a', '#8affc8'][i % 3] : '#3a4658'); } c.restore();
    });
}, 0.24);
face('beaver', [130, 0.18, 520, 1250], (c, p) => {
    chest(c, '#f0a030', '#d87a1a', '#8a480a'); for (const s of SIDES) line(c, [[50 + s * 18, 86], [50 + s * 24, 124]], '#fff2a0', 5);
    turned(c, p, 0.9, () => {
        for (const s of SIDES) oval(c, 50 + s * 27, 34, 7, 7.4, '#6a4226'); blob(c, [[50, 22], [72, 30], [80, 54], [70, 76], [50, 84], [30, 76], [20, 54], [28, 30]], grad(c, 24, 24, 78, 82, '#b07a4a', '#8a5830', '#4e2e16')); for (const s of SIDES) oval(c, 50 + s * 10, 65, 12, 9.4, '#d8a878'); blob(c, [[41, 54], [50, 51], [59, 54], [55, 61], [45, 61]], '#2a1810');
        eyes(c, p, { x: 14, y: 45, r: 5.2, brow: '#4e2e16', thick: 3.4 }); mouth(c, p, { y: 71, w: 9 }); plate(c, 44, 70, 5.6, 10 + p.open * 2, 1.2, '#fff2c0', '#c8a85a'); plate(c, 50.4, 70, 5.6, 10 + p.open * 2, 1.2, '#fff2c0', '#c8a85a');
        blob(c, [[20, 34], [26, 14], [50, 6], [74, 14], [80, 34], [50, 27]], grad(c, 22, 6, 78, 34, '#fff07a', '#ffd22a', '#c8900c')); blob(c, [[16, 36], [50, 25], [84, 36], [82, 40], [50, 31], [18, 40]], '#ffd22a'); line(c, [[50, 7], [50, 26]], '#c8900c', 3); line(c, [[74, 40], [88, 28]], '#c89a5a', 3);
    });
});
face('wobbler', [105, 0.3, 700, 1150], (c, p) => {
    c.fillStyle = '#0c4a5a'; c.fillRect(-4, -4, 108, 124); turned(c, p, 1.2, () => {
        const o = p.open * 10; blob(c, [[50, 14], [76, 26], [88, 56], [76, 88], [50, 100], [24, 88], [12, 56], [24, 26]], grad(c, 14, 16, 88, 96, '#5ae0b0', '#e8f0d0', '#ff7a4a')); for (let i = 0; i < 18; i++) oval(c, 26 + (i * 13) % 50, 22 + (i * 7) % 16, 2.4, 1.8, '#1a8a70');
        eyes(c, p, { x: 20, y: 44, r: 9, white: '#fff8d0', iris: '#0a0a10', brow: '#0e5a4a', thick: 4 }); blob(c, [[18, 72 - p.m.smile * 2], [50, 66], [82, 72 - p.m.smile * 2], [70, 80 + o], [50, 84 + o], [30, 80 + o]], '#5a0c18', '#c84a2a', 2); for (let i = 0; i < 8; i++) poly(c, [[25 + i * 6.6, 69.4], [30 + i * 6.6, 69.4], [27.6 + i * 6.6, 77]], '#ffffff');
        for (const s of SIDES) { curve(c, [50 + s * 14, 92 + o * 0.4], [50 + s * 22, 106], [50 + s * 12, 112], '#c8d0d8', 2.4); curve(c, [50 + s * 12, 112], [50 + s * 4, 112], [50 + s * 6, 104], '#c8d0d8', 2.4); } line(c, [[50, 14], [50, -6]], '#e8eef4', 1.2); oval(c, 50, 13, 3, 3, '#c8d0d8');
    });
}, 0.07);
face('lantern', [160, 0.07, 440, 1300], (c, p, color) => {
    const g = c.createRadialGradient(70, 22, 2, 70, 22, 80); g.addColorStop(0, '#5ac8f0'); g.addColorStop(0.35, '#123a5a'); g.addColorStop(1, '#030812'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124);
    turned(c, p, 0.8, () => {
        blob(c, [[50, 32], [76, 38], [92, 64], [84, 96], [50, 112], [16, 96], [8, 64], [24, 38]], grad(c, 10, 34, 90, 110, '#4a3a6a', '#2a2044', '#0e0a1c')); eyes(c, p, { x: 19, y: 55, r: 6.4, white: '#d8f4ff', iris: '#0a1020', brow: '#0e0a1c', thick: 3 }); const o = p.open * 9; blob(c, [[12, 74], [50, 68 - p.m.smile], [88, 74], [78, 92 + o], [50, 98 + o], [22, 92 + o]], '#0a0410', '#6a5a90', 1.6);
        for (let i = 0; i < 9; i++) { poly(c, [[17 + i * 7.6, 72], [21 + i * 7.6, 72], [19 + i * 7.6, 82 + (i % 2) * 5]], '#d8f0f0'); poly(c, [[21 + i * 7, 94 + o], [25 + i * 7, 94 + o], [23 + i * 7, 84 + o - (i % 2) * 4]], '#b8d8dc'); } const x = 70 + Math.sin(p.t) * 4; curve(c, [50, 34], [46, 6], [x, 18], '#4a3a6a', 3); c.globalAlpha = 0.4; oval(c, x, 22, 13, 13, color); c.globalAlpha = 1; oval(c, x, 22, 6.4, 6.4, '#eaffff');
        for (let i = 0; i < 7; i++) oval(c, 26 + i * 8, 108 - Math.abs(i - 3) * 1.4, 2.6, 2.6, '#f4f8ff'); // pearls: a lady, whatever she eats
    });
}, 0.1);
face('cuckoo', [330, 0.1, 500, 2300], (c, p) => {
    c.fillStyle = '#2a1c14'; c.fillRect(-4, -4, 108, 124); poly(c, [[50, -4], [104, 34], [104, 46], [50, 8], [-4, 46], [-4, 34]], '#8a5a30'); plate(c, 10, 84, 80, 40, 3, '#6a4426', '#3a2414');
    turned(c, p, 1.2, () => {
        blob(c, [[50, 22], [68, 28], [74, 48], [68, 76], [58, 96], [42, 96], [32, 76], [26, 48], [32, 28]], grad(c, 28, 24, 74, 94, '#a8b4c0', '#76828e', '#3e4852')); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) curve(c, [35 + i * 5, 76 + r * 5], [37.5 + i * 5, 79 + r * 5], [40 + i * 5, 76 + r * 5], '#e8ecf0', 1); for (let i = -1; i <= 1; i++) curve(c, [50, 24], [50 + i * 6, 12], [50 + i * 13, 7], '#76828e', 3);
        eyes(c, p, { x: 10, y: 46, r: 5.4, iris: '#5a2a08', brow: '#3e4852', thick: 3 }); c.beginPath(); c.arc(60, 46, 8, 0, 7); c.strokeStyle = '#f0c84a'; c.lineWidth = 1.8; c.stroke(); curve(c, [68, 48], [80, 66], [72, 88], '#f0c84a', 1); const o = p.open * 8; poly(c, [[42, 58], [58, 58], [50, 70 + o * 0.3]], '#e89a2a'); poly(c, [[44, 61 + o * 0.5], [56, 61 + o * 0.5], [50, 72 + o]], '#b8701a');
        plate(c, 34, 88, 32, 8, 3, '#8a1c34'); oval(c, 50, 92, 4, 4, '#fff6d8'); line(c, [[50, 92], [50, 89.4]], '#2a1c14', 0.8); line(c, [[50, 92], [52, 92]], '#2a1c14', 0.8);
    });
});
face('wheel', [88, 0.25, 640, 1100], (c, p) => {
    const a = p.t * 0.6; for (let i = 0; i < 12; i++) { const b = a + i * Math.PI / 6, on = (i + Math.floor(p.t * 5)) % 3; line(c, [[50, 58], [50 + Math.cos(b) * 50, 58 + Math.sin(b) * 50]], '#7a2a5a', 2); oval(c, 50 + Math.cos(b) * 48, 58 + Math.sin(b) * 48, on ? 5 : 6.4, on ? 5 : 6.4, ['#ff5a9a', '#ffe05a', '#5ae0ff'][i % 3]); }
    c.beginPath(); c.arc(50, 58, 41, 0, 7); c.strokeStyle = '#d83a7a'; c.lineWidth = 5; c.stroke(); turned(c, p, 0.8, () => { oval(c, 50, 58, 30, 30, '#a01c4a'); oval(c, 49, 57, 27.6, 27.6, '#e8386a'); for (const s of SIDES) { blob(c, [[50 + s * 10, 34], [50 + s * 25, 40], [50 + s * 29, 16]], '#ffd23a'); } eyes(c, p, { x: 11, y: 52, r: 6.4, lamp: '#ffe05a', brow: '#5a0c28', thick: 4 }); mouth(c, p, { y: 70, w: 16, teeth: '#ffffff' }); });
}, 0.1);
face('globe', [112, 0.1, 460, 1200], (c, p) => {
    curve(c, [84, 14], [108, 60], [70, 100], '#c89a3a', 5); poly(c, [[34, 122], [66, 122], [58, 104], [42, 104]], '#8a5a2a'); oval(c, 50, 54, 42, 42, '#2a6ab0'); oval(c, 46, 50, 36, 36, '#4a9ae0'); c.save(); c.beginPath(); c.arc(50, 54, 41, 0, 7); c.clip(); const x = (p.t * 4) % 110;
    for (const k of [-110, 0, 110]) { blob(c, [[10 + x + k, 24], [30 + x + k, 18], [38 + x + k, 32], [26 + x + k, 44], [30 + x + k, 62], [20 + x + k, 74], [12 + x + k, 50]], '#6ac05a'); blob(c, [[62 + x + k, 26], [84 + x + k, 22], [88 + x + k, 40], [74 + x + k, 50], [78 + x + k, 72], [66 + x + k, 66]], '#8ac85a'); } c.globalAlpha = 0.45; c.fillStyle = '#04081c'; c.fillRect(60 + p.dx, 0, 60, 116); c.globalAlpha = 1; c.restore();
    turned(c, p, 1, () => { eyes(c, p, { x: 15, y: 48, r: 7, iris: '#12304a', brow: '#f0e8d0', thick: 4 }); mouth(c, p, { y: 70, w: 14 }); }); oval(c, 50, 10, 4, 3, '#c89a3a');
});
face('barista', [94, 0.2, 560, 1350], (c, p) => {
    for (const x of [30, 70]) for (let i = 0; i < 3; i++) { c.globalAlpha = 0.3; oval(c, x + Math.sin(p.t * 2 + i) * 5, 10 - ((p.t * 16 + i * 10) % 26), 6 + i, 4 + i, '#ffffff'); } c.globalAlpha = 1; plate(c, 14, 14, 72, 100, 10, grad(c, 14, 14, 86, 112, '#e8ecf0', '#a8b0ba', '#5a626c'), '#3a4048'); plate(c, 10, 8, 80, 12, 4, '#8a5a34');
    turned(c, p, 0.4, () => { for (const s of SIDES) { oval(c, 50 + s * 18, 40, 12.4, 12.4, '#3a4048'); } eyes(c, p, { x: 18, y: 40, r: 10, white: '#fff6dc', iris: '#5a2a0c', brow: '#3a4048', thick: 4, ring: 0.2 }); for (const s of SIDES) line(c, [[50 + s * 18, 40], [50 + s * 18 + Math.cos(p.t * 2 + s) * 7, 40 + Math.sin(p.t * 2) * 7]], '#d83a2a', 1.4); plate(c, 26, 62, 48, 13 + p.open * 6, 5, '#1c1410'); for (let i = 0; i < 6; i++) plate(c, 29 + i * 7.4, 62, 5, 5, 1, '#d8dce0'); blob(c, [[32, 60], [50, 57], [68, 60], [74, 56], [66, 66], [50, 62], [34, 66], [26, 56]], '#3a2010'); line(c, [[50, 78 + p.open * 6], [50, 96]], '#5a2a0c', 3); plate(c, 40, 94, 20, 14, 5, '#ffffff'); });
}, 0.1);
face('late', [62, 0.06, 420, 900], (c, p) => {
    c.fillStyle = '#1c1a24'; c.fillRect(-4, -4, 108, 124); plate(c, 40, -6, 20, 22, 3, '#2a2c38', '#0a0a10'); for (let i = 0; i < 4; i++) { c.globalAlpha = 0.32; oval(c, 50 + Math.sin(p.t * 1.6 + i) * 9 + i * 5, 4 - ((p.t * 15 + i * 9) % 30), 9 + i * 2, 6 + i, '#8a8c98'); } c.globalAlpha = 1;
    turned(c, p, 0.5, () => {
        oval(c, 50, 56, 43, 43, '#12141c'); oval(c, 50, 56, 38, 38, grad(c, 16, 18, 84, 94, '#5a70c8', '#34489a', '#161e4a')); for (let i = 0; i < 12; i++) oval(c, 50 + Math.cos(i * 0.524) * 40.500, 56 + Math.sin(i * 0.524) * 40.500, 1.7, 1.7, '#c8a050');
        eyes(c, p, { x: 15, y: 48, r: 8, iris: '#141a3a', brow: '#0c0e18', thick: 4.6, ring: 0.4 }); oval(c, 50, 60, 4.4, 4, '#2a3a86'); mouth(c, p, { y: 73, w: 13 }); shine(c, [[24, 36], [40, 23], [44, 27], [28, 42]], 0.3);
    });
    oval(c, 50, 104, 9, 9, '#c8a050'); oval(c, 50, 104, 6.500, 6.500, '#fff0b8'); for (const s of SIDES) poly(c, [[50 + s * 14, 100], [50 + s * 50, 100], [50 + s * 50, 108], [50 + s * 14, 106]], '#8a1f1c');
}, 0.14);
face('drift', [96, 0.2, 520, 980], (c, p) => { // three balls, a hat too small, and a scarf somebody gave up for him
    c.fillStyle = '#7fb2dc'; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 22; i++) oval(c, (i * 37 + Math.sin(p.t + i) * 5) % 104, (i * 23 + p.t * 16) % 122, 1.7, 1.7, '#ffffff'); oval(c, 50, 122, 46, 34, '#dbe8f6'); oval(c, 46, 118, 40, 28, '#f4f9ff');
    turned(c, p, 0.8, () => {
        oval(c, 50, 55, 35, 33, '#cfe0f2'); oval(c, 48, 53, 32.5, 30.5, '#f6faff'); for (const s of SIDES) { c.globalAlpha = 0.5; oval(c, 50 + s * 23, 64, 6.4, 4.4, '#ff9aa6'); c.globalAlpha = 1; }
        eyes(c, p, { x: 13, y: 47, r: 5.6, white: '#23242c', iris: '#0c0c12', brow: '#7a5236', thick: 4.4, ring: 0 }); mouth(c, p, { y: 74, w: 11 }); poly(c, [[45, 54], [55, 55], [51 + p.look * 2, 70]], '#f08a30'); for (let i = 0; i < 3; i++) line(c, [[47 + i, 57 + i * 3.4], [52, 58 + i * 3.4]], '#c8661a', 1);
        blob(c, [[24, 30], [30, 12], [50, 5], [70, 12], [76, 30], [50, 24]], '#2f7fc0'); blob(c, [[21, 32], [50, 22], [79, 32], [77, 39], [50, 29], [23, 39]], '#ffffff'); oval(c, 50, 3, 7, 7, '#ffffff');
    });
    blob(c, [[20, 84], [50, 93], [80, 84], [82, 95], [50, 104], [18, 95]], '#d23a32'); poly(c, [[60, 96], [72, 94], [76, 122], [62, 122]], '#b82c26'); for (let i = 0; i < 2; i++) line(c, [[63 + i, 104 + i * 9], [74 + i, 103 + i * 9]], '#ffffff', 2.6);
}, 0.12);
face('pike', [84, 0.24, 420, 760], (c, p) => { // green water, a duck's bill full of teeth, and an old hook in the corner of it
    c.fillStyle = '#1f5a74'; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 12; i++) { const y = 118 - (p.t * 14 + i * 27) % 124; c.globalAlpha = 0.5; oval(c, (i * 31 + Math.sin(p.t + i) * 4) % 102, y, 1.4 + i % 3, 1.4 + i % 3, '#bfe8f4'); c.globalAlpha = 1; } blob(c, [[14, 122], [22, 74], [50, 58], [78, 74], [86, 122]], '#4c6b30');
    turned(c, p, 0.8, () => {
        blob(c, [[20, 58], [24, 24], [50, 12], [76, 24], [80, 58], [70, 76], [30, 76]], '#56762f'); blob(c, [[28, 34], [50, 18], [72, 34], [66, 52], [34, 52]], '#6d8f3c'); for (const [x, y] of [[26, 48], [32, 60], [74, 48], [68, 60], [44, 24], [58, 25]]) oval(c, x, y, 3, 2, '#d8e08a');
        eyes(c, p, { x: 17, y: 34, r: 8, white: '#fffbe6', iris: '#c8861a', brow: '#2f4a1c', thick: 5.4, ring: 0 }); const o = 5 + 9 * (p.open ?? 0); blob(c, [[20, 66 + o], [50, 60 + o], [80, 66 + o], [74, 82 + o], [50, 88 + o], [26, 82 + o]], '#f0eac0'); blob(c, [[24, 64], [76, 64], [73, 68 + o], [50, 71 + o], [27, 68 + o]], '#7a2f34'); for (let i = 0; i < 9; i++) poly(c, [[27 + i * 5.4, 70 + o], [31.6 + i * 5.4, 70 + o], [29.3 + i * 5.4, 62 + o]], '#ffffff'); blob(c, [[17, 60], [50, 47], [83, 60], [78, 67], [50, 63], [22, 67]], '#7d9f48'); for (const s of SIDES) oval(c, 50 + s * 5, 55, 1.6, 2.2, '#2f4a1c');
        line(c, [[80, 58], [84, 68], [82, 76], [76, 76], [75, 71]], '#d9ae5a', 3); line(c, [[80, 58], [92, 40], [104, 34]], '#f4ecd8', 1.4);
    });
}, 0.08);
face('marzipan', [128, 0.2, 520, 1250], (c, p) => { // almond paste, half a biscuit for a hat, a moustache of chocolate, three medals
    chest(c, '#d84a5a', '#b83040', '#7a1c2a'); for (const s of SIDES) { oval(c, 50 + s * 38, 95, 13, 6, '#e8b440', '#8a5a18'); for (let i = -2; i < 3; i++) line(c, [[50 + s * 38 + i * 4.4, 97], [50 + s * 38 + i * 5, 107]], '#e8b440', 2); } line(c, [[24, 90], [74, 118]], '#4a78c8', 6); for (const [i, k] of ['#e8b440', '#f49a2a', '#58b46a'].entries()) { line(c, [[66 + i * 9, 94], [66 + i * 9, 100]], '#fbf7ee', 4); oval(c, 66 + i * 9, 104, 4, 4, k, '#6a4418'); }
    turned(c, p, 1, () => {
        for (const s of SIDES) oval(c, 50 + s * 26, 54, 5.4, 7, '#ecc894'); oval(c, 50, 54, 26, 27, grad(c, 26, 28, 76, 84, '#fbeecb', '#f0d6a0', '#c89a5c')); for (const s of SIDES) { c.globalAlpha = 0.5; oval(c, 50 + s * 16, 63, 6.4, 4.4, '#f08a86'); c.globalAlpha = 1; }
        eyes(c, p, { x: 10.5, y: 48, r: 5.8, iris: '#3a2418', brow: '#7a4a28', thick: 3.6, ring: 0.42 }); mouth(c, p, { y: 73, w: 7 }); oval(c, 50, 58, 5.4, 4.8, '#eeae8c'); for (const s of SIDES) blob(c, [[50, 65], [50 + s * 10, 64], [50 + s * 20, 68], [50 + s * 27, 58 - p.m.smile], [50 + s * 24, 71], [50 + s * 12, 73]], '#5a3220', '#341a10', 1);
        c.beginPath(); c.moveTo(12, 34); c.bezierCurveTo(14, -4, 86, -4, 88, 34); c.bezierCurveTo(70, 26, 30, 26, 12, 34); c.fillStyle = '#6a3c24'; c.fill(); c.strokeStyle = '#e8b440'; c.lineWidth = 2.6; c.stroke(); for (let i = 0; i < 7; i++) oval(c, 24 + i * 8.6, 16 + Math.abs(i - 3) * 2.6, 1.3, 1.3, '#3a1e12'); oval(c, 50, 17, 6.4, 6.4, '#d23f3a', '#fbf7ee'); oval(c, 50, 17, 2.4, 2.4, '#fbf7ee');
    });
}, 0.06);
face('sack', [82, 0.24, 360, 900], (c, p) => { // black plastic full of dents, tied up on top, a bauble that nobody took off him
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#f0b8a0'); g.addColorStop(1, '#7a6a80'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 4; i++) plate(c, 4 + i * 26, 8 + (i % 2) * 6, 13, 20, 2, i === 2 ? '#ffd98a' : '#6a7a98', '#f4ead4');
    turned(c, p, 1, () => {
        poly(c, [[2, 74], [16, 44], [24, 78]], '#3f7a48'); poly(c, [[-4, 90], [12, 58], [24, 92]], '#4a8a54'); for (const [x, y, q] of [[9, 66, '#e0453a'], [15, 80, '#f6c12a']]) oval(c, x, y, 3.4, 3.4, q); blob(c, [[36, 2], [44, 9], [50, 1], [58, 9], [66, 3], [60, 22], [42, 22]], '#3a4250');
        blob(c, [[44, 20], [58, 20], [76, 34], [90, 62], [92, 96], [84, 122], [16, 122], [8, 96], [12, 62], [28, 34]], grad(c, 14, 20, 88, 120, '#5a6678', '#353d4b', '#1f242e')); shine(c, [[24, 50], [34, 36], [38, 38], [29, 56]], 0.3); shine(c, [[82, 70], [86, 90], [83, 100], [80, 80]], 0.18); for (const [a, b, d] of [[[46, 24], [38, 36], [24, 44]], [[56, 24], [64, 36], [80, 46]], [[30, 100], [40, 106], [56, 104]]]) curve(c, a, b, d, '#1c2028', 1.6);
        for (let i = 0; i < 3; i++) line(c, [[41, 16 + i * 3], [61, 15 + i * 3]], i % 2 ? '#b0804a' : '#e0b470', 2.8); curve(c, [58, 18], [72, 14], [70, 28], '#e0b470', 2.4);
        eyes(c, p, { x: 14.5, y: 60, r: 9.6, iris: '#2a2430', brow: '#14171d', thick: 5.4, ring: 0 }); mouth(c, p, { y: 86, w: 15, dark: '#0c0c12', lip: '#14171d', teeth: '#f4ead4' });
    });
}, 0.1);
face('scraper', [88, 0.18, 400, 1000], (c, p) => { // a head like the top of a tower: a cornice, lit windows, an aerial with a red lamp, and eyes that have not been shut for weeks
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#f6d28a'); g.addColorStop(1, '#58ab5a'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); plate(c, 2, 62, 16, 60, 1, '#58ab5a', '#3c7a40'); plate(c, 84, 50, 18, 72, 1, '#8a5aa6', '#5c3a72');
    ['#e2493c', '#f6c23a', '#3f84cc', '#f08a35'].forEach((q, i) => plate(c, 16 + i * 17, 94, 17, 28, 2, q, '#3a3040'));
    turned(c, p, 1, () => {
        line(c, [[50, 18], [50, 4]], '#aeb8c2', 2.6); oval(c, 50, 4, 3.4, 3.4, '#ff5a4a'); plate(c, 38, 12, 24, 10, 2, '#5a6fb0', '#2f3d70'); plate(c, 28, 18, 44, 12, 2, '#44568e', '#2f3d70'); plate(c, 16, 32, 68, 60, 4, grad(c, 16, 32, 84, 92, '#7088d0', '#5a6fb0', '#3c4c84'), '#2a3560'); plate(c, 12, 27, 76, 9, 3, '#fff3dc', '#b8a480'); plate(c, 12, 88, 76, 9, 3, '#fff3dc', '#b8a480');
        for (const s of SIDES) for (let i = 0; i < 2; i++) plate(c, 50 + s * 30 - 2.6, 42 + i * 18, 5.2, 11, 1, '#ffe08a', '#2a3560'); for (const s of SIDES) { oval(c, 50 + s * 13.4, 54, 12, 12, '#33406c'); curve(c, [50 + s * 5, 68], [50 + s * 13, 72], [50 + s * 21, 67], '#8f7ab0', 2.6); }
        eyes(c, p, { x: 13.4, y: 54, r: 9.4, iris: '#2a2430', brow: '#1f2848', thick: 5.6, ring: 0 }); const o = p.open * 6; plate(c, 34, 76 - p.m.smile, 32, 6 + o, 2, '#22283f', '#fff3dc'); for (let i = 1; i < 5; i++) line(c, [[34 + i * 6.4, 77 - p.m.smile], [34 + i * 6.4, 81 + o - p.m.smile]], '#fff3dc', 1.6);
    });
}, 0.08);
face('klamot', [92, 0.3, 430, 1150], (c, p) => { // a boiler for a head, a headlamp and a hubcap for eyes, a radiator grille for a mouth
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#e8b480'); g.addColorStop(1, '#6a5648'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 3; i++) { oval(c, 12 + i * 5, 112 - i * 11, 17, 8, '#2a2828'); oval(c, 12 + i * 5, 110 - i * 11, 8, 3, '#484444'); }
    plate(c, 14, 92, 72, 40, 6, '#c8542e', '#6a2a18'); plate(c, 40, 82, 20, 14, 3, '#7a7f86', '#4a4e54');
    turned(c, p, 1, () => {
        line(c, [[66, 22], [72, 6]], '#7a7f86', 5); oval(c, 73, 5, 6, 3, '#4a4e54'); plate(c, 22, 20, 56, 66, 14, grad(c, 22, 20, 78, 86, '#8fb0a8', '#6a8f88', '#466660'), '#344c48'); for (const [x, y] of [[28, 26], [72, 26], [28, 80], [72, 80]]) oval(c, x, y, 1.9, 1.9, '#c8d4d0'); blob(c, [[60, 64], [74, 60], [76, 74], [66, 78]], '#a8583a');
        for (const s of SIDES) { oval(c, 50 + s * 13, 46, 11.6, 11.6, s < 0 ? '#c8ccd0' : '#e8a040'); oval(c, 50 + s * 13, 46, 9.4, 9.4, '#33302e'); }
        eyes(c, p, { x: 13, y: 46, r: 8.2, iris: '#3a2418', brow: '#3a3a3e', thick: 4.8, ring: 0 }); const o = p.open * 6; plate(c, 33, 66 - p.m.smile, 34, 9 + o, 3, '#22201f', '#aeb4b8'); for (let i = 1; i < 6; i++) line(c, [[33 + i * 5.7, 67 - p.m.smile], [33 + i * 5.7, 74 + o - p.m.smile]], '#aeb4b8', 1.6);
    });
}, 0.12);
face('bonfiend', [105, 0.35, 520, 1300], (c, p) => { // tongues of fire for hair, soot for eyebrows, logs round his neck
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#1c2450'); g.addColorStop(1, '#4a2a3a'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); c.globalAlpha = 0.35; oval(c, 50, 60, 54, 56, '#ff7a20'); c.globalAlpha = 1; for (let i = 0; i < 9; i++) oval(c, (i * 41 + 7) % 100, 110 - (i * 23 + p.t * 22) % 116, 1.2, 1.2, '#ffc060');
    turned(c, p, 1, () => {
        const lick = (x, top, w, color, k) => { const s = Math.sin(p.t * 5 + k) * 4; blob(c, [[x - w, 84], [x - w * 0.9, 52], [x - w * 0.3 + s, (top + 52) / 2], [x + s * 1.6, top], [x + w * 0.4 + s, (top + 52) / 2], [x + w * 0.9, 52], [x + w, 84]], color); };
        lick(24, 20, 15, '#e0361a', 0); lick(76, 16, 15, '#e0361a', 1.4); lick(50, -2, 25, '#ee4a1c', 2.2); lick(34, 14, 15, '#ff7a24', 3); lick(66, 18, 15, '#ff7a24', 4.1); blob(c, [[50, 24], [72, 40], [78, 64], [68, 86], [50, 92], [32, 86], [22, 64], [28, 40]], grad(c, 20, 24, 80, 92, '#ff9a34', '#ffb844', '#ffe27a'));
        eyes(c, p, { x: 13, y: 54, r: 8.4, iris: '#5a2010', brow: '#2a1c1a', thick: 5.4 }); mouth(c, p, { y: 74, w: 13 });
    });
    for (let i = 0; i < 6; i++) { line(c, [[4 + i * 17, 118], [13 + i * 15, 96]], i % 2 ? '#6a4630' : '#83583a', 11); oval(c, 13 + i * 15, 95, 5.4, 4.6, '#e2ba84'); }
}, 0.12);
face('saur', [88, 0.3, 560, 1250], (c, p) => { // a skull with plaster in its hair, and behind it a row of plates
    c.fillStyle = '#7a4e30'; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 30; i++) oval(c, (i * 37) % 104, (i * 53) % 122, 2 + i % 3, 1.6, i % 2 ? '#8c5e3c' : '#64402a');
    for (let i = 0; i < 4; i++) poly(c, [[2 + i * 7, 96 - i * 13], [10 + i * 7, 74 - i * 15], [22 + i * 6, 92 - i * 13]], i % 2 ? '#f0b878' : '#e2a560'); for (let i = 0; i < 4; i++) oval(c, 50 - i * 5, 96 + i * 7, 13, 6, i % 2 ? '#d8c598' : '#f4e8c8');
    turned(c, p, 0.9, () => {
        blob(c, [[50, 14], [74, 20], [84, 42], [76, 60], [68, 80], [50, 87], [32, 80], [24, 60], [16, 42], [26, 20]], grad(c, 20, 16, 80, 84, '#fff6dc', '#f0e0b8', '#c4ac78')); for (const s of SIDES) { oval(c, 50 + s * 16, 45, 12, 12, '#3a2c22'); oval(c, 50 + s * 5, 65, 2, 3, '#5a4630'); c.globalAlpha = 0.5; oval(c, 50 + s * 24, 63, 6, 4, '#f2a898'); c.globalAlpha = 1; }
        eyes(c, p, { x: 16, y: 45, r: 7.4, iris: '#2f7a4a', brow: '#c8b080', thick: 4.4, ring: 0 }); mouth(c, p, { y: 75, w: 13, teeth: '#ffffff' }); blob(c, [[30, 20], [44, 8], [66, 10], [72, 20], [56, 25], [40, 24]], '#ffffff'); line(c, [[40, 14], [46, 20], [55, 15]], '#c8c0b0', 1.2);
    });
}, 0.1);
face('nova', [120, 0.15, 520, 1700], (c, p) => {
    c.fillStyle = '#0a0824'; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 26; i++) { c.globalAlpha = 0.5 + 0.5 * Math.sin(p.t * 2 + i); oval(c, (i * 41) % 100, (i * 29) % 116, 1, 1, '#ffffff'); } c.globalAlpha = 1; chest(c, '#3a3a5a', '#24243e', '#101022'); poly(c, [[42, 90], [50, 95], [42, 101]], '#ff5a7a'); poly(c, [[58, 90], [50, 95], [58, 101]], '#ff5a7a');
    turned(c, p, 0.8, () => { for (const s of SIDES) { oval(c, 50 + s * 20, 48, 19, 19, '#4a4a6a'); oval(c, 50 + s * 20, 48, 15, 15, '#1a1a38'); for (let i = 0; i < 9; i++) oval(c, 50 + s * 20 + Math.cos(i * 0.7 + p.t * 0.5) * 10, 48 + Math.sin(i * 0.7 + p.t * 0.5) * 10, 1.1, 1.1, '#ffe9a0'); } eyes(c, p, { x: 20, y: 48, r: 7, lamp: '#8a9aff', brow: '#d8d8f0', thick: 4, ring: 0 }); plate(c, 40, 64, 20, 9, 4, '#4a4a6a'); mouth(c, p, { y: 77, w: 9 }); for (const s of SIDES) curve(c, [50 + s * 14, 28], [50 + s * 32, 12], [50 + s * 40, 26 + Math.sin(p.t * 2 + s) * 2], '#d8d8f0', 5); });
}, 0.18);
face('titan', [70, 0.02, 500, 1500], (c, p) => {
    chest(c, '#e84a3a', '#b8281c', '#5e100c'); plate(c, 34, 94, 32, 20, 3, '#ffd23a'); c.fillStyle = '#5e100c'; for (let i = 0; i < 3; i++) c.fillRect(38 + i * 9, 98, 6, 12);
    turned(c, p, 0.5, () => { plate(c, 24, 22, 52, 60, 6, grad(c, 24, 22, 76, 82, '#e8ecf2', '#b0b8c4', '#5e6874'), '#3a424c'); for (const s of SIDES) { plate(c, s < 0 ? 14 : 76, 40, 10, 22, 3, '#e84a3a', '#5e100c'); } poly(c, [[50, 24], [44, 4], [50, -4], [56, 4]], '#e84a3a'); plate(c, 29, 40, 42, 15, 4, '#160c10'); const lid = Math.max(0.12, p.m.lid * (1 - p.blink)); for (const s of SIDES) { plate(c, 50 + s * 10 - 7 + p.look, 47.5 - 4.4 * lid, 14, 8.8 * lid, 2, '#ff3a2a'); plate(c, 50 + s * 10 - 3 + p.look, 47.5 - 2 * lid, 5, 3.6 * lid, 1, '#ffe0b0'); } line(c, [[29, 38 - p.m.brow], [50, 41 + p.m.brow], [71, 38 - p.m.brow]], '#3a424c', 3.4); for (let i = 0; i < 6; i++) { const h = 3 + p.open * 8 * (0.5 + 0.5 * Math.sin(i * 2 + p.t * 20)); c.fillStyle = '#3a424c'; c.fillRect(33 + i * 6, 69 - h / 2, 4, h); } });
}, 0.16);
face('grabski', [145, 0.3, 660, 1450], (c, p) => {
    plate(c, 0, -6, 100, 128, 6, '#e83a7a', '#8a1440'); plate(c, 8, 12, 84, 66, 4, '#1c2a4a', '#ffd23a'); for (let i = 0; i < 9; i++) oval(c, 5 + i * 11.3, 4, 3, 3, (i + Math.floor(p.t * 4)) % 2 ? '#fff2a0' : '#d8a020'); for (let i = 0; i < 7; i++) oval(c, 14 + i * 12, 75, 8, 7, ['#8a5ad0', '#ffb040', '#5ac8a0', '#ff7a9a'][i % 4]);
    turned(c, p, 1.4, () => { eyes(c, p, { x: 14, y: 36, r: 8.4, iris: '#5a1030', brow: '#ffd23a', thick: 4 }); const o = p.open * 4; line(c, [[50, 8], [50, 48]], '#c8d0d8', 3); for (const s of [-1, 0, 1]) { curve(c, [50, 48], [50 + s * (13 + o), 54], [50 + s * (7 + o), 65], '#e8eef4', 2.6); } oval(c, 50, 48, 4, 3.4, '#98a4b0'); }); blob(c, [[24, 92], [50, 88], [76, 92], [70, 104 + p.open * 6], [50, 108 + p.open * 6], [30, 104 + p.open * 6]], '#2a0614', '#ffd23a', 2.4); for (let i = 0; i < 5; i++) plate(c, 31 + i * 8, 90, 6, 5, 1, '#ffffff');
}, 0.1);
face('vacuum', [210, 0.02, 380, 2100], (c, p) => {
    c.fillStyle = '#1a2028'; c.fillRect(-4, -4, 108, 124); oval(c, 50, 62, 47, 44, '#10141a'); oval(c, 50, 58, 46, 42, '#e8edf2'); oval(c, 50, 58, 40, 36, '#c8d0d8'); const a = p.t * 6; for (const s of SIDES) for (let i = 0; i < 3; i++) line(c, [[50 + s * 38, 98], [50 + s * 38 + Math.cos(a * s + i * 2.1) * 14, 98 + Math.sin(a * s + i * 2.1) * 9]], '#4a5560', 1.8);
    turned(c, p, 0.8, () => { plate(c, 20, 36, 60, 38, 12, '#0a1216'); const lid = Math.max(0.12, p.m.lid * (1 - p.blink)); for (const s of SIDES) { c.save(); c.translate(50 + s * 14 + p.look, 50); c.rotate(-s * p.m.brow * 0.12); plate(c, -6, -7 * lid, 12, 14 * lid, 4, '#5affdc'); c.restore(); } for (let i = 0; i < 8; i++) { const h = 1.6 + p.open * 7 * Math.abs(Math.sin(i * 1.7 + p.t * 17)); c.fillStyle = '#5affdc'; c.fillRect(34 + i * 4, 66 - h / 2, 2.6, h); } oval(c, 50, 84, 4.4, 4.4, p.m.brow < 0 ? '#ff4a3a' : '#5ae07a'); });
}, 0.1);
face('rider', [76, 0.05, 400, 1000], (c, p) => {
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#5a5e6a'); g.addColorStop(1, '#20222a'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 10; i++) { c.globalAlpha = 0.5; oval(c, (i * 29 + p.t * 8) % 104, (i * 37 + p.t * 11) % 120, 1.3, 1.3, '#c8c8c8'); } c.globalAlpha = 1; blob(c, [[50, 76], [80, 84], [102, 100], [108, 124], [-8, 124], [-2, 100], [20, 84]], '#16181e');
    turned(c, p, 0.6, () => { blob(c, [[50, 4], [74, 14], [84, 44], [78, 82], [62, 96], [38, 96], [22, 82], [16, 44], [26, 14]], grad(c, 18, 6, 82, 94, '#3e424c', '#262932', '#101218')); blob(c, [[50, 20], [66, 28], [70, 50], [62, 76], [50, 84], [38, 76], [30, 50], [34, 28]], '#050608'); eyes(c, p, { x: 9, y: 47, r: 3.6, lamp: '#c8e0f0', brow: null, ring: 0 }); poly(c, [[38, 58], [50, 54], [62, 58], [60, 78 + p.open * 3], [50, 84 + p.open * 4], [40, 78 + p.open * 3]], '#8a929e'); for (let i = -2; i <= 2; i++) line(c, [[50 + i * 4, 64], [50 + i * 3.6, 74 + p.open * 3]], '#2a2e36', 1.6); for (let i = -2; i <= 2; i++) poly(c, [[50 + i * 9 - 4, 18 + Math.abs(i) * 4], [50 + i * 9 + 4, 18 + Math.abs(i) * 4], [50 + i * 10, -2 + Math.abs(i) * 7]], '#8a929e'); });
}, 0.12);
face('brolly', [125, 0.2, 500, 1350], (c, p) => {
    c.fillStyle = '#16101f'; c.fillRect(-4, -4, 108, 124); chest(c, '#3a2a4a', '#221830', '#0e0a16'); poly(c, [[34, 86], [50, 100], [66, 86], [60, 112], [40, 112]], '#f0e8e0'); poly(c, [[44, 96], [56, 96], [50, 104]], '#b01c34');
    turned(c, p, 0.7, () => {
        blob(c, [[50, 26], [68, 32], [74, 50], [66, 72], [50, 84], [34, 72], [26, 50], [32, 32]], grad(c, 28, 28, 74, 82, '#e8e0ec', '#c0b0c8', '#7a688a')); eyes(c, p, { x: 11, y: 50, r: 5, white: '#fff2c8', iris: '#8a1424', brow: '#1c1226', thick: 3.6 }); blob(c, [[47, 54], [53, 54], [55, 62], [50, 65], [45, 62]], '#a898b4'); mouth(c, p, { y: 71, w: 9 }); for (const s of SIDES) poly(c, [[50 + s * 4, 70.6], [50 + s * 7, 70.4], [50 + s * 5.6, 77]], '#ffffff');
        blob(c, [[2, 40], [10, 16], [30, 2], [50, -4], [70, 2], [90, 16], [98, 40], [86, 33], [74, 39], [62, 32], [50, 38], [38, 32], [26, 39], [14, 33]], grad(c, 4, 0, 96, 40, '#5a4478', '#3a2a52', '#1a1228')); for (const x of [26, 50, 74]) curve(c, [50, -4], [50 + (x - 50) * 0.8, 10], [x, 38], '#8a70a8', 1.2); line(c, [[50, -4], [50, -12]], '#c8b0e0', 2.6); // the umbrella is his hat, and his wings
    });
}, 0.1);
face('zakwas', [92, 0.22, 380, 900], (c, p) => { // dough over the rim of his bowl: he swells with every word, and a blister pops now and then
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#5a3420'); g.addColorStop(1, '#2a160e'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); oval(c, 88, 30, 30, 40, '#7a3a1a'); oval(c, 90, 32, 14, 20, '#e08a3a'); const b = Math.sin(p.t * 1.3) * 2 + p.open * 3;
    turned(c, p, 0.7, () => {
        blob(c, [[50, 6 - b], [74, 14 - b], [90, 36], [94, 66], [84, 98], [50, 106], [16, 98], [6, 66], [10, 36], [26, 14 - b]], grad(c, 14, 4, 86, 104, '#fff4d6', '#ecd6a4', '#b8945a')); shine(c, [[28, 18], [44, 11], [48, 17], [34, 26], [24, 32]], 0.55);
        for (let i = 0; i < 5; i++) { const u = (p.t * 0.35 + i * 0.37) % 1, x = [22, 78, 34, 68, 50][i], y = [40, 34, 80, 84, 22][i]; oval(c, x, y, 5.5 * u, 5 * u, '#fff8e2'); oval(c, x - u, y - u * 1.4, 2 * u, 1.6 * u, '#ffffff'); }
        eyes(c, p, { x: 14, y: 48, r: 6, iris: '#4a2a14', brow: '#a8804a', thick: 4, ring: 0 }); for (const s of SIDES) { c.globalAlpha = 0.35; oval(c, 50 + s * 27, 62, 7, 5, '#e89a6a'); c.globalAlpha = 1; } mouth(c, p, { y: 70, w: 13, dark: '#7a4a24', lip: '#c8a064' });
    });
    blob(c, [[-6, 94], [20, 101], [50, 104], [80, 101], [106, 94], [106, 124], [-6, 124]], grad(c, 0, 94, 100, 122, '#6a98c8', '#4878a8', '#284a70')); for (let i = 0; i < 6; i++) oval(c, 4 + i * 18.4, 111, 3, 3, '#f0f4f8');
}, 0.14);
face('fever', [96, 0.25, 420, 1050], (c, p) => { // giant hot-water-bottle face with rosy cheeks, gold knitted scarf, and an ice pack cap
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#dceaf4'); g.addColorStop(1, '#98b8d0'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124);
    chest(c, '#e24a3c', '#b82e24', '#7a1c16'); plate(c, 12, 88, 76, 18, 8, '#f4b63c', '#b8821c');
    turned(c, p, 0.85, () => {
        oval(c, 50, 56, 30, 29, grad(c, 22, 26, 78, 86, '#ffb2a4', '#f68878', '#d0584a'));
        for (const s of SIDES) { c.globalAlpha = 0.55; oval(c, 50 + s * 18, 63, 7, 5, '#ff4848'); c.globalAlpha = 1; }
        // Ice pack resting on top of his head
        oval(c, 50, 26, 22, 10, '#58d4f0', '#2a8ab8'); plate(c, 43, 14, 14, 7, 3, '#ffffff', '#98b8c8');
        eyes(c, p, { x: 12, y: 51, r: 6.4, iris: '#3a221c', brow: '#6a281e', thick: 4.4 });
        mouth(c, p, { y: 72, w: 12, dark: '#6a1c18', lip: '#b83c34' });
    });
}, 0.12);
face('legate', [148, 0.1, 560, 1250], (c, p) => { // a bottle cap with a chin, under a helmet with a broom for a crest: everything about him has been stamped
    const g = c.createLinearGradient(0, 0, 0, 116); g.addColorStop(0, '#c98a4a'); g.addColorStop(1, '#5a3420'); c.fillStyle = g; c.fillRect(-4, -4, 108, 124); for (let i = 0; i < 5; i++) oval(c, [8, 90, 20, 80, 96][i], [12, 20, 60, 52, 74][i], 7, 4, ['#d8a03a', '#b8501e', '#e0b04a', '#a8401a', '#d08a2a'][i]);
    chest(c, '#c8382c', '#a02a20', '#5e1612'); for (let i = 0; i < 4; i++) plate(c, 22 + i * 1.5, 92 + i * 7, 56 - i * 3, 6, 2, i % 2 ? '#c8ccd2' : '#e4e8ec', '#7c848e'); oval(c, 50, 98, 5, 5, '#e8b23c', '#8a5a14');
    turned(c, p, 0.8, () => {
        for (let i = -6; i <= 6; i++) line(c, [[50 + i * 2.6, 22], [50 + i * 5.4 + Math.sin(p.t * 1.6 + i) * 0.8, 1 + i * i * 0.34]], i % 2 ? '#d8402e' : '#a82a1e', 4.4);
        const rim = Array.from({ length: 42 }, (_, i) => { const a = i / 42 * Math.PI * 2, r = i % 2 ? 33 : 30; return [50 + Math.cos(a) * r, 56 + Math.sin(a) * r * 0.98]; }); poly(c, rim, '#9aa4b0'); oval(c, 50, 56, 27, 26.5, grad(c, 26, 30, 74, 82, '#f0dcc0', '#dcbc94', '#a88058'));
        blob(c, [[22, 50], [24, 30], [50, 17], [76, 30], [78, 50], [68, 41], [50, 38], [32, 41]], grad(c, 22, 18, 78, 50, '#f2d27a', '#d09a34', '#8a5c1a')); for (const s of SIDES) blob(c, [[50 + s * 28, 46], [50 + s * 29, 70], [50 + s * 21, 78], [50 + s * 19, 64], [50 + s * 22, 48]], '#c08c30'); shine(c, [[34, 30], [46, 23], [49, 27], [38, 34]], 0.5);
        eyes(c, p, { x: 11, y: 54, r: 5, iris: '#3a4a5a', brow: '#6a4020', thick: 3.2 }); curve(c, [50, 55], [45, 64], [51, 65], '#a87a50', 1.6); mouth(c, p, { y: 74, w: 10, dark: '#5a1c18', lip: '#9a5040' });
    });
}, 0.1);
