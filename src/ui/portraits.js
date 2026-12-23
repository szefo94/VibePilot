/**
 * The talking heads of the comms panel (ui/questHud.js): small portraits drawn on a 2D canvas, no image files.
 *
 * drawPortrait() paints one frame of a face: it breathes, blinks, turns a little (the features slide over the head, so
 * it reads as round), its brows follow the mood and its mouth opens with `open`. Everything is drawn in a space 100 wide
 * and 116 high and scaled to the canvas. Randomness is fxRandom: a portrait must not move the seeded map.
 *
 *   FACES   key → painter; the keys are what SPEAKERS (game/questData.js) and faceOf() name
 *   addFace a face that belongs to one place only (key, { paint(c, p, color), noise }), painted with the same `brush`
 *   MOODS   calm · glad · worried · angry · sad · shock
 */
import { fxRandom } from '../core/offSeed.js';

export const PORTRAIT = Object.freeze({ w: 100, h: 116 });
/** brow: inner end up (+) or down (−) · lift: whole brow · lid: how far the eye is open · smile: mouth corners. */
const MOODS = Object.freeze({
    calm: { brow: 0, lift: 0, lid: 0.86, smile: 0.3 },
    glad: { brow: 0.3, lift: 1.2, lid: 0.9, smile: 1 },
    worried: { brow: 1.6, lift: 0.8, lid: 1, smile: -0.5 },
    angry: { brow: -1.9, lift: -0.9, lid: 0.68, smile: -0.7 },
    sad: { brow: 1.7, lift: -0.2, lid: 0.6, smile: -0.8 },
    shock: { brow: 0.7, lift: 2.6, lid: 1.22, smile: -0.2 },
});
export const MOOD_NAMES = Object.freeze(Object.keys(MOODS));

const TAU = Math.PI * 2;
/** Fill (and stroke) a closed smooth shape through points [x, y]. */
function blob(c, pts, fill, stroke = null, lw = 1) {
    smooth(c, pts); c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function smooth(c, pts) {
    const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    c.beginPath();
    c.moveTo(...mid(pts[n - 1], pts[0]));
    for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...mid(pts[i], pts[(i + 1) % n]));
    c.closePath();
}
function poly(c, pts, fill) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fillStyle = fill; c.fill(); }
function line(c, pts, color, lw) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
function curve(c, a, q, b, color, lw) { c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...q, ...b); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.stroke(); }
function oval(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); c.fillStyle = fill; c.fill(); }
const grad = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };

/** The outline of a head; `jaw` is its half width at the jaw corner, `chin` at the chin, `top` how far a bald crown rises. */
const headShape = (jaw, chin, long = 0, top = 0) => [[50, 21 - top * 1.3], [66 - top * 0.3, 23 - top * 0.7], [72, 38], [71, 54], [50 + jaw, 68 + long], [50 + chin, 80 + long], [50, 83 + long], [50 - chin, 80 + long], [50 - jaw, 68 + long], [29, 54], [28, 38], [34 + top * 0.3, 23 - top * 0.7]];

/**
 * A human head. `f` describes the face, `p` the moment: { t, open, m (mood), blink, dx, dy (the turn) }.
 * Layers, back to front: hair behind · neck and clothes · head with its shading · features · hair in front · gear.
 */
function human(c, f, p) {
    const { dx, dy, open, m, blink } = p, sk = f.skin;
    c.save(); c.translate(dx * 0.35, dy * 0.3); f.back?.(c, p); c.restore();
    // Neck, its shadow, then the clothes over it
    c.save(); c.translate(dx * 0.12, 0);
    poly(c, [[50 - f.neck, 66], [50 + f.neck, 66], [50 + f.neck + 3, 100], [50 - f.neck - 3, 100]], sk[1]);
    poly(c, [[50 - f.neck, 72], [50 + f.neck, 72], [50 + f.neck + 1, 86], [50, 93], [50 - f.neck - 1, 84]], sk[2]);
    c.restore();
    f.clothes(c, p);
    c.save(); c.translate(dx * 0.45, dy * 0.5); c.rotate(dx * 0.006);
    // Ears
    for (const s of [-1, 1]) { const x = 50 + s * 21.5 - dx * 0.5; oval(c, x, 53, 3.6, 6, sk[1], s * 0.15); oval(c, x + s * 0.4, 53.5, 1.8, 3.6, sk[2], s * 0.15); }
    // Head: lit from the upper left, the far side in shade, a rim of the screen's light on the right
    const shape = headShape(f.jaw, f.chin, f.long + open * 1.6, f.top);
    blob(c, shape, grad(c, 32, 24, 70, 80, sk[0], sk[0], sk[1]));
    c.save(); smooth(c, shape); c.clip();
    blob(c, [[62 + dx, 18], [80, 20], [82, 90], [48, 92], [57 + dx, 76], [66 + dx, 62], [63 + dx, 46]], sk[1]);
    blob(c, [[69 + dx, 26], [80, 30], [78, 86], [58, 88], [68 + dx, 70], [71 + dx, 52]], sk[2]);
    c.globalAlpha = 0.5; line(c, [[72.5, 34], [72, 54], [50 + f.jaw + 0.5, 67 + f.long]], f.rim, 1.4); c.globalAlpha = 1;
    // Cheekbones, eye sockets, and what this face adds under the features (stubble, wrinkles, make-up)
    c.translate(dx, dy);
    c.globalAlpha = 0.35; oval(c, 40, 47, 7.4, 5.2, sk[2]); oval(c, 60, 47, 7.4, 5.2, sk[2]); c.globalAlpha = 1;
    c.globalAlpha = 0.5; oval(c, 37.5, 60, 5.4, 3.2, f.blush); oval(c, 62.5, 60, 4.6, 3.2, f.blush); c.globalAlpha = 1;
    f.under?.(c, p);
    // Eyes
    const lid = Math.max(0.04, m.lid * (1 - blink)) * f.eye.open;
    for (const s of [-1, 1]) {
        const x = 50 + s * 9.8, y = 48;
        c.save();
        c.beginPath(); c.ellipse(x, y, f.eye.w, 3.5 * lid, s * f.eye.tilt, 0, TAU); c.fillStyle = '#f3f1ea'; c.fill(); c.clip();
        const ix = x + dx * 0.35 + p.look, iy = y + dy * 0.3 + 0.2;
        oval(c, ix, iy, 2.75, 2.9, f.eye.color); oval(c, ix, iy, 1.35, 1.45, '#0b0a0c'); oval(c, ix - 1, iy - 1.1, 0.75, 0.75, '#ffffff');
        c.globalAlpha = 0.3; oval(c, x, y - 3.6, 6, 2, '#201418'); c.globalAlpha = 1;
        c.restore();
        curve(c, [x - f.eye.w, y + 0.4 * lid + s * -f.eye.tilt * 4], [x, y - 7.2 * lid], [x + f.eye.w, y + 0.4 * lid + s * f.eye.tilt * 4], f.eye.lash, f.eye.lashW);
        c.globalAlpha = 0.45; curve(c, [x - f.eye.w * 0.8, y + 2.6], [x, y + 5.6], [x + f.eye.w * 0.8, y + 2.4], sk[2], 0.9); c.globalAlpha = 1;
        // Brow: its inner end moves with the mood
        const by = y - 7.6 - m.lift, inner = by - m.brow, outer = by + 0.9 + m.brow * 0.25;
        c.beginPath(); c.moveTo(x - s * 5.4, inner); c.quadraticCurveTo(x + s * 1, by - 2.2, x + s * 6.6, outer);
        c.quadraticCurveTo(x + s * 1, by - 2.2 + f.brow.h, x - s * 5.4, inner + f.brow.h); c.closePath(); c.fillStyle = f.brow.color; c.fill();
    }
    // Nose: the shaded side, the tip, the nostrils
    const n = f.nose;
    poly(c, [[50.6, 46], [52.4, 48], [53.4 + n * 0.5, 58.5], [50, 60.5]], sk[1]);
    blob(c, [[46.4 - n, 59.2], [50, 56.4], [53.8 + n, 59.2], [52.4, 61.4], [50, 62], [47.4, 61.4]], sk[1]);
    c.globalAlpha = 0.85; oval(c, 47.8, 61, 1.1, 0.7, sk[3]); oval(c, 52.3, 61, 1.1, 0.7, sk[3]); c.globalAlpha = 0.7; oval(c, 49.2, 56.6, 1, 2.2, sk[4]); c.globalAlpha = 1;
    // Mouth: a dark opening between two lips, the corners set by the mood
    const my = 69.5 + f.long * 0.6, w = f.mouth.w - open * 1.6 + Math.max(0, m.smile) * 1.2, up = m.smile * 1.7, o = open * 5.2;
    if (open > 0.06) {
        c.save();
        c.beginPath(); c.moveTo(50 - w, my - up); c.quadraticCurveTo(50, my - 1.6 + up * 0.2, 50 + w, my - up); c.quadraticCurveTo(50, my + o * 1.9 + up * 0.6, 50 - w, my - up); c.closePath();
        c.fillStyle = '#3a0f14'; c.fill(); c.clip();
        c.fillStyle = '#efe9dc'; c.fillRect(50 - w, my - 3, w * 2, 3 + Math.min(1.2, o * 0.3));
        oval(c, 50, my + o * 1.15 + 1.6, w * 0.6, 2.1, '#a8484c');
        c.restore();
    }
    curve(c, [50 - w, my - up], [50, my - 0.8 + up * 0.9 - open], [50 + w, my - up], f.mouth.line, 1.1);
    c.globalAlpha = 0.9; curve(c, [50 - w * 0.72, my + o * 0.62 + 1.3 - up * 0.4], [50, my + o * 1.05 + 2.6 + up * 0.5], [50 + w * 0.72, my + o * 0.62 + 1.3 - up * 0.4], f.mouth.color, f.mouth.full); c.globalAlpha = 1;
    curve(c, [46.5, my + 6.2 + o * 0.7], [50, my + 7.2 + o * 0.7], [53.5, my + 6.2 + o * 0.7], sk[2], 0.9);
    f.over?.(c, p);
    c.restore(); // the head's clip and the turn of the features
    f.front?.(c, p);
    c.restore();
}

// --- The cast --------------------------------------------------------------------------------------------------------
// skin: lit · shade · deep shade · darkest · highlight
const COLE = {
    skin: ['#a86c48', '#845033', '#5f3724', '#35190f', '#cf9670'], rim: '#ffd23a', blush: '#9a4c38', neck: 9.5, jaw: 17, chin: 8.5, long: 0, nose: 0.9,
    eye: { w: 5.1, open: 1, tilt: 0.05, color: '#4a2a16', lash: '#160c0a', lashW: 1.7 }, brow: { h: 2.1, color: '#1c1010' },
    mouth: { w: 7, line: '#4a1d1a', color: '#9a4a42', full: 2.3 },
    clothes(c) {
        blob(c, [[50, 84], [70, 88], [94, 97], [104, 124], [-4, 124], [6, 97], [30, 88]], grad(c, 10, 88, 90, 118, '#3c4a5c', '#2a3546', '#1a2230'));
        poly(c, [[38, 85], [50, 106], [31, 98]], '#46566b'); poly(c, [[62, 85], [50, 106], [70, 98]], '#33415a');
        poly(c, [[42, 88], [50, 102], [58, 88], [55, 118], [45, 118]], '#c9d2dc'); poly(c, [[47.6, 96], [52.4, 96], [54, 118], [46, 118]], '#141a26');
        for (const x of [10, 78]) for (let i = 0; i < 3; i++) poly(c, [[x, 99 + i * 3.4], [x + 12, 97.4 + i * 3.4], [x + 12, 99 + i * 3.4], [x, 100.6 + i * 3.4]], '#ffd23a');
        line(c, [[69, 106], [75, 104], [81, 106]], '#ffd23a', 1.4); oval(c, 75, 107, 1.8, 1.8, '#ffe892'); // wings
    },
    under(c) { c.globalAlpha = 0.5; curve(c, [41, 63], [39, 66], [40, 69], '#5f3724', 0.8); curve(c, [59, 63], [61.5, 66], [60, 69], '#5f3724', 0.8); c.globalAlpha = 1; },
    front(c, { dx, t }) {
        // Cropped hair with silver at the temple, a headset over it
        blob(c, [[26, 47], [24, 28], [36, 12], [54, 9], [70, 16], [76, 32], [74.5, 47], [70.5, 38], [65, 28.5], [52 + dx, 25], [38 + dx, 28.5], [31, 36], [29.5, 44]], grad(c, 30, 10, 74, 44, '#3b2c2a', '#1d1413', '#120b0b'));
        c.globalAlpha = 0.8; for (let i = 0; i < 4; i++) curve(c, [28.6 + i * 1.7, 40 - i * 2.2], [30 + i * 2, 30 - i * 2], [37 + i * 2.6, 22 - i * 1.8], '#a9a4a2', 0.7); c.globalAlpha = 1;
        curve(c, [24.5, 46], [27, 6], [52, 5.6], '#20262f', 3.6); curve(c, [52, 5.6], [76, 6.5], [77, 46], '#171c24', 3.6); curve(c, [27, 34], [31, 9], [52, 7], '#5b6878', 0.9);
        blob(c, [[20, 42], [28, 41], [29.5, 52], [27, 62], [20, 61], [17.5, 52]], '#2b333f'); oval(c, 22.6, 52, 3, 6.2, '#ffd23a'); oval(c, 22.2, 52, 1.9, 4.8, '#20262f');
        blob(c, [[74, 42], [81, 43], [83, 52], [80, 61], [74, 61]], '#1c222b');
        curve(c, [22, 60], [24, 77], [40 + dx * 0.8, 77.5], '#20262f', 1.8); oval(c, 41.5 + dx * 0.8, 77.3, 3.3, 2, '#11151b'); oval(c, 25, 63, 0.9, 0.9, Math.sin(t * 5) > 0 ? '#5dff8a' : '#1c5a30');
    },
};
const VOSS = {
    skin: ['#f2c9ae', '#d59f84', '#b07760', '#6d3a2e', '#fff0e2'], rim: '#9fe8ff', blush: '#e8937e', neck: 8, jaw: 15, chin: 6.5, long: -0.5, nose: 0.1,
    eye: { w: 5.5, open: 1.14, tilt: -0.03, color: '#3f8f7c', lash: '#3a1c14', lashW: 1.4 }, brow: { h: 1.7, color: '#8a3f1e' },
    mouth: { w: 6.6, line: '#8a4238', color: '#cf7468', full: 1.9 },
    back(c, { t }) { // an untidy bun with a pencil through it
        const s = Math.sin(t * 1.7) * 0.6;
        blob(c, [[24, 30], [40, 10], [62, 10], [78, 30], [80, 56], [74, 74], [66, 66], [34, 66], [25, 73], [20, 54]], '#7c3415');
        blob(c, [[50 + s, 1], [64 + s, 0], [71, 9], [66, 18], [52, 19], [44, 12]], grad(c, 46, 2, 70, 18, '#d06a30', '#8e3d18'));
        curve(c, [48, 12], [57 + s, 3], [68, 9], '#e58a4c', 0.9); curve(c, [47, 15], [58 + s, 8], [69, 13], '#5e260f', 0.8);
        line(c, [[42, 17], [77, 1]], '#f0c23c', 2); line(c, [[77, 1], [80, -0.4]], '#e8b8a0', 2);
    },
    clothes(c) {
        blob(c, [[50, 86], [66, 88], [88, 97], [98, 124], [2, 124], [12, 97], [34, 88]], grad(c, 14, 90, 88, 116, '#eef3f2', '#cfd9da', '#93a4ab'));
        poly(c, [[39, 86], [50, 104], [61, 86], [58, 124], [42, 124]], '#2f6f7a'); for (let i = 0; i < 4; i++) line(c, [[43.5, 101 + i * 5], [56.5, 101 + i * 5]], '#3f8a96', 1.2);
        poly(c, [[37, 85], [50, 106], [41, 116], [28, 94]], '#f8fbfa'); poly(c, [[63, 85], [50, 106], [59, 116], [72, 94]], '#c2ced1');
        poly(c, [[70, 104], [82, 102], [84, 116], [72, 117]], '#b5c3c8'); line(c, [[74, 107], [74.6, 99]], '#ff6b4a', 1.5); line(c, [[78, 106.5], [78.4, 98]], '#3a6cff', 1.5);
    },
    under(c) { c.globalAlpha = 0.55; for (const [x, y] of [[37, 57], [40, 58.6], [43, 57.4], [57.4, 57.6], [60.4, 58.8], [63.4, 57], [50, 54.6]]) oval(c, x, y, 0.6, 0.55, '#b4694a'); c.globalAlpha = 1; },
    over(c, { t }) { // round glasses, with the screen reflected in them
        for (const s of [-1, 1]) {
            const x = 50 + s * 9.9;
            oval(c, x, 48.6, 8.4, 7.7, 'rgba(159, 232, 255, 0.13)');
            c.save(); c.beginPath(); c.ellipse(x, 48.6, 8, 7.3, 0, 0, TAU); c.clip(); c.globalAlpha = 0.28 + 0.06 * Math.sin(t * 2.3); poly(c, [[x - 8, 47], [x - 1, 40], [x + 2, 40], [x - 8, 51]], '#ffffff'); poly(c, [[x - 5, 56], [x + 7, 43], [x + 8.4, 44], [x - 3, 57]], '#ffffff'); c.restore();
            c.beginPath(); c.ellipse(x, 48.6, 8.4, 7.7, 0, 0, TAU); c.strokeStyle = '#2a2222'; c.lineWidth = 1.5; c.stroke();
        }
        curve(c, [48.4, 47.6], [50, 46], [51.6, 47.6], '#2a2222', 1.5);
    },
    front(c, { dx, t }) {
        const s = Math.sin(t * 1.9) * 0.5;
        blob(c, [[26, 58], [23, 38], [29, 20], [46, 11], [62, 13], [75, 24], [77, 42], [75, 58], [71.5, 44], [67, 34], [58 + dx, 25], [48 + dx, 23], [40 + dx, 30], [32, 38], [28.6, 48]], grad(c, 28, 12, 76, 50, '#e07a3c', '#b4501f', '#7a3112'));
        curve(c, [47 + dx, 23], [36, 21], [29, 38], '#f3a268', 0.9); curve(c, [50 + dx, 22.6], [66, 21], [72.6, 40], '#8e3d18', 0.9); curve(c, [44, 15], [33, 18], [27.6, 34], '#f3a268', 0.7);
        curve(c, [46 + dx, 23], [42 + s, 33], [36 + s * 2, 39], '#c65c28', 1.5); curve(c, [28, 48], [25 + s, 62], [28 + s * 2, 72], '#b4501f', 2); curve(c, [73.4, 50], [77 + s, 62], [73 + s * 2, 74], '#8e3d18', 2);
    },
};
const ROOK = {
    skin: ['#e0b79c', '#b98a72', '#8a5d50', '#4a2620', '#f7dcc6'], rim: '#ff7a7a', blush: '#b9786a', neck: 10.5, jaw: 18.4, chin: 10.5, long: 2, nose: 0.5,
    eye: { w: 5, open: 0.86, tilt: 0.06, color: '#7f96a6', lash: '#2a1a1a', lashW: 1.4 }, brow: { h: 2.6, color: '#5c5759' },
    mouth: { w: 7.2, line: '#5c2a28', color: '#a5695f', full: 1.4 },
    clothes(c) {
        blob(c, [[50, 82], [72, 86], [96, 95], [106, 124], [-6, 124], [4, 95], [28, 86]], grad(c, 8, 88, 92, 118, '#4a1f27', '#2c1219', '#170a0f'));
        poly(c, [[33, 80], [50, 97], [47, 112], [27, 92]], '#5c2731'); poly(c, [[67, 80], [50, 97], [53, 112], [73, 92]], '#3a171f');
        line(c, [[33, 80], [50, 97], [67, 80]], '#d9a441', 1.3); line(c, [[50, 97], [50, 118]], '#d9a441', 1);
        for (const y of [103, 110]) { oval(c, 45.5, y, 1.4, 1.4, '#e8bd62'); oval(c, 54.5, y, 1.4, 1.4, '#a97c2c'); }
        c.beginPath(); c.arc(76, 106, 4.4, 0, TAU); c.strokeStyle = '#d9a441'; c.lineWidth = 1.2; c.stroke(); line(c, [[76, 100], [76, 112]], '#d9a441', 1.2); // Meridian's mark
    },
    under(c) {
        c.globalAlpha = 0.2; blob(c, [[31, 60], [42, 65], [58, 65], [69, 60], [66, 78], [50, 87], [34, 78]], '#3f3a42'); c.globalAlpha = 1; // stubble
        c.globalAlpha = 0.6; curve(c, [43.5, 62], [40, 66], [41, 71], '#7a5046', 0.9); curve(c, [56.5, 62], [60, 66], [59, 71], '#7a5046', 0.9);
        curve(c, [41, 33], [50, 31.6], [59, 33], '#a5796a', 0.7); curve(c, [43, 36.4], [50, 35.4], [57, 36.4], '#a5796a', 0.7); c.globalAlpha = 1;
    },
    over(c) { line(c, [[63.4, 36], [62, 43]], '#f3cdbd', 1.3); line(c, [[61.6, 53], [60, 62.4]], '#f3cdbd', 1.4); line(c, [[62.4, 53.4], [60.9, 62]], '#8a4a44', 0.6); }, // the scar over his left eye
    front(c, { dx }) {
        blob(c, [[27, 47], [25, 28], [34, 14], [52, 9], [69, 15], [75.5, 30], [73.5, 47], [71, 36], [66, 27], [58 + dx, 22], [44 + dx, 22], [34, 28], [29.6, 38]], grad(c, 28, 10, 74, 40, '#c4c4ca', '#7d7e88', '#44454f'));
        for (let i = 0; i < 6; i++) curve(c, [36 + i * 5 + dx, 24 - Math.min(i, 5 - i) * 0.7], [36 + i * 5.4, 14 - Math.min(i, 5 - i)], [44 + i * 4.4, 11.4 - Math.min(i, 5 - i) * 0.4], i % 2 ? '#5b5c66' : '#e8e8ee', 0.7);
    },
};
const OTTO = {
    skin: ['#e6c8b4', '#bf9a88', '#8d6a62', '#4c302e', '#fae6d6'], rim: '#c9a0ff', blush: '#c28a80', neck: 7, jaw: 14.6, chin: 7, long: 2.4, top: 8, nose: 1.5,
    eye: { w: 4.7, open: 0.8, tilt: 0.12, color: '#6d8fc4', lash: '#6a4c48', lashW: 1.1 }, brow: { h: 2.8, color: '#e6e2e4' },
    mouth: { w: 6.2, line: '#6e4440', color: '#b07f74', full: 1.1 },
    clothes(c) {
        blob(c, [[50, 88], [66, 91], [84, 99], [92, 124], [8, 124], [16, 99], [34, 91]], grad(c, 14, 90, 86, 118, '#6b5a7e', '#4b3d5c', '#2b2238'));
        poly(c, [[41, 87], [50, 102], [59, 87], [57, 124], [43, 124]], '#e3dccb'); poly(c, [[45, 95], [50, 99], [55, 95], [55, 102], [50, 99.6], [45, 102]], '#7a2f3a'); // a bow tie
        curve(c, [36, 90], [42, 108], [46, 124], '#83709a', 2.4); curve(c, [64, 90], [58, 108], [54, 124], '#3d304c', 2.4);
        oval(c, 72, 107, 2.6, 2.6, '#b98d4b'); oval(c, 72, 107, 1.4, 1.4, '#2b2238'); // an old radio operator's badge
    },
    under(c) {
        c.globalAlpha = 0.6;
        for (const y of [30, 33.4, 36.8]) curve(c, [39, y + 0.8], [50, y - 0.8], [61, y + 0.8], '#a88274', 0.7);
        for (const s of [-1, 1]) { const x = 50 + s * 9.8; curve(c, [x - 5, 53], [x, 56.4], [x + 5, 53], '#94706a', 1); curve(c, [x + s * 6, 46], [x + s * 8, 45], [x + s * 9.4, 43.4], '#a88274', 0.7); curve(c, [x + s * 6, 48.6], [x + s * 8.4, 49], [x + s * 10, 49.6], '#a88274', 0.7); curve(c, [50 + s * 5.4, 62], [50 + s * 10, 66], [50 + s * 9.4, 74], '#94706a', 1.1); }
        c.globalAlpha = 0.35; oval(c, 40, 24, 1.7, 1.1, '#94706a'); oval(c, 58, 27, 1.3, 0.9, '#94706a'); c.globalAlpha = 1;
    },
    over(c) { c.globalAlpha = 0.95; blob(c, [[43, 66], [50, 64.2], [57, 66], [60.6, 70], [55, 68.6], [50, 67.6], [45, 68.6], [39.4, 70]], '#eeeaec'); c.globalAlpha = 1; }, // a white moustache
    front(c, { t }) {
        const s = Math.sin(t * 1.3) * 0.5;
        blob(c, [[28, 54], [21 + s, 46], [23, 32], [30, 27], [31.6, 36], [30.4, 46]], '#e9e5ea'); blob(c, [[72, 54], [79 + s, 46], [77, 32], [70, 27], [69, 36], [70.2, 46]], '#a9a3b2');
        curve(c, [40, 16], [47, 9 + s], [58, 11], '#efecef', 0.8); curve(c, [44, 14], [53, 8 + s], [62, 14], '#cfc9d4', 0.8); // three hairs, combed
        curve(c, [27, 52], [25, 14], [50, 13.4], '#3a3129', 2.2); curve(c, [50, 13.4], [74, 14], [73.4, 52], '#2a231d', 2.2); // his headphones from 1946
        blob(c, [[21, 45], [29, 44], [30.4, 53], [28, 62], [21, 61], [18.6, 53]], '#4a3a2a'); oval(c, 23.6, 53, 2.6, 5.4, '#b98d4b'); blob(c, [[71, 45], [78, 46], [80, 53], [77, 61], [71, 61]], '#33281e');
    },
};
/** A pilot behind a visor, in the speaker's colour: aces, wingmen, anybody without a face of their own. */
function pilot(c, p, color) {
    const { dx, dy, open, t } = p;
    blob(c, [[50, 84], [74, 90], [94, 100], [102, 124], [-2, 124], [6, 100], [26, 90]], grad(c, 10, 88, 90, 118, '#4a5148', '#30362f', '#1b1f1b'));
    line(c, [[30, 91], [38, 122]], '#161916', 4); line(c, [[70, 91], [62, 122]], '#161916', 4);
    c.save(); c.translate(dx * 0.5, dy * 0.5); c.rotate(dx * 0.008);
    const shell = [[50, 6], [72, 10], [82, 30], [81, 56], [73, 74], [62, 84], [38, 84], [27, 74], [19, 56], [18, 30], [28, 10]];
    blob(c, shell, grad(c, 24, 10, 80, 80, '#e9edf2', '#aab3bf', '#59626e'));
    c.save(); smooth(c, shell); c.clip();
    c.fillStyle = color; c.globalAlpha = 0.9; poly(c, [[45 + dx * 0.5, 2], [55 + dx * 0.5, 2], [58 + dx, 34], [42 + dx, 34]], color); c.globalAlpha = 1;
    c.translate(dx, dy);
    blob(c, [[24, 34], [50, 28], [76, 34], [78, 50], [64, 58], [50, 55], [36, 58], [22, 50]], grad(c, 26, 30, 74, 58, '#12202c', '#26475c', '#0a1218'), '#1a1f26', 2);
    c.globalAlpha = 0.5; blob(c, [[29, 36], [46, 32], [44, 38], [31, 45]], '#bfe9ff'); c.globalAlpha = 0.35; line(c, [[56, 53], [70, 50]], color, 1.6); c.globalAlpha = 1;
    // Oxygen mask: it moves with the jaw
    const o = open * 1.6;
    blob(c, [[38, 57], [50, 54], [62, 57], [66, 70 + o], [58, 82 + o], [42, 82 + o], [34, 70 + o]], grad(c, 36, 56, 64, 84, '#3b434b', '#1b2025'), '#0e1114', 1);
    oval(c, 50, 71 + o, 6.4, 6, '#0f1316'); for (let i = -2; i <= 2; i++) line(c, [[45.6, 71 + o + i * 1.9], [54.4, 71 + o + i * 1.9]], i % 2 ? '#454f58' : color, 0.9);
    c.restore();
    curve(c, [50, 84 + o], [48, 100], [36, 120], '#22282d', 5.4); for (let i = 0; i < 6; i++) line(c, [[45.6 - i * 1.7, 90 + i * 5], [51 - i * 2, 91.4 + i * 5]], '#3a434a', 0.9);
    oval(c, 24, 52, 1.2, 1.2, Math.sin(t * 6) > 0 ? '#ff5a4a' : '#5a1a14');
    c.restore();
}
/** A voice with no picture: a dark figure against the static. `shape`: 'hood' (the Archivist) or 'cap' (an unknown officer). */
function shadow(c, p, color, shape) {
    const { dx, dy, open, t } = p;
    const g = c.createRadialGradient(50, 46, 4, 50, 50, 62); g.addColorStop(0, `color-mix(in srgb, ${color} 55%, #000)`); g.addColorStop(1, '#040308'); c.fillStyle = g; c.fillRect(0, 0, 100, 116);
    c.save(); c.translate(dx * 0.6, dy * 0.5);
    blob(c, [[50, 84], [72, 88], [92, 98], [100, 124], [0, 124], [8, 98], [28, 88]], '#07060b');
    poly(c, [[41, 66], [59, 66], [62, 92], [38, 92]], '#07060b');
    blob(c, headShape(15.5, 8, 1 + open * 1.8), '#07060b');
    if (shape === 'hood') { blob(c, [[29, 56], [21, 46], [23, 31], [31, 26]], '#07060b'); blob(c, [[71, 56], [79, 46], [77, 31], [69, 26]], '#07060b'); curve(c, [26, 50], [25, 13], [50, 12.6], '#07060b', 3); curve(c, [50, 12.6], [75, 13], [74, 50], '#07060b', 3); oval(c, 24, 53, 5, 8.6, '#07060b'); oval(c, 76, 53, 5, 8.6, '#07060b'); }
    else blob(c, [[25, 36], [22, 24], [34, 10], [52, 6], [70, 11], [79, 25], [75, 36], [50, 31]], '#07060b');
    c.globalAlpha = 0.75; curve(c, [71.5, 32], [74, 48], [66, 69], color, 1.3); curve(c, [66, 86], [84, 91], [95, 108], color, 1.3); c.globalAlpha = 1;
    // Only the eyes catch some light
    const on = 1 - p.blink; for (const s of [-1, 1]) { c.globalAlpha = 0.75 * on; oval(c, 50 + s * 9 + dx * 0.7, 48 + dy * 0.6, 2.6, 0.9 + 0.5 * p.m.lid, color); } c.globalAlpha = 1;
    // Its voice, as a trace
    c.beginPath(); for (let i = 0; i <= 40; i++) { const x = 22 + i * 1.4, a = Math.sin((i / 40) * Math.PI) * (0.6 + open * 9); c.lineTo(x, 104 + Math.sin(i * 1.1 + t * 23) * Math.sin(i * 0.37 + t * 9) * a); }
    c.strokeStyle = color; c.lineWidth = 1.1; c.stroke();
    c.restore();
}
/** STAHLMOND: what is left of a crew in an iron helmet, the lamp behind the glass still burning. */
function stahlmond(c, p, color) {
    const { dx, dy, open, t } = p, glow = 0.65 + 0.2 * Math.sin(t * 2.1) + open * 0.35;
    blob(c, [[50, 82], [76, 87], [98, 98], [106, 124], [-6, 124], [2, 98], [24, 87]], grad(c, 8, 86, 92, 118, '#6b6458', '#413c36', '#1e1b19'));
    for (const x of [16, 28, 72, 84]) oval(c, x, 102 + Math.abs(x - 50) * 0.08, 1.9, 1.9, '#8a8272');
    c.save(); c.translate(dx * 0.4, dy * 0.4);
    oval(c, 50, 48, 37, 38, grad(c, 18, 14, 84, 84, '#a29a88', '#6a6256', '#2a2622')); oval(c, 50, 49, 30, 31, '#1b1815');
    const g = c.createRadialGradient(50, 58, 3, 50, 50, 31); g.addColorStop(0, `color-mix(in srgb, ${color} 60%, #4a1608)`); g.addColorStop(1, '#0a0405'); oval(c, 50, 49, 28, 29, g);
    c.save(); c.beginPath(); c.ellipse(50, 49, 28, 29, 0, 0, TAU); c.clip(); c.translate(dx * 0.8, dy * 0.6);
    // The skull
    const bone = grad(c, 36, 26, 64, 76, '#d9cfae', '#a4977a', '#5a4c3e');
    blob(c, [[50, 24], [65, 28], [70, 42], [66, 55], [59, 62], [41, 62], [34, 55], [30, 42], [35, 28]], bone);
    blob(c, [[40, 63 + open * 6], [60, 63 + open * 6], [59, 74 + open * 6], [50, 77 + open * 6], [41, 74 + open * 6]], bone);
    for (const s of [-1, 1]) { oval(c, 50 + s * 8.6, 45, 6, 6.6, '#120808', s * 0.2); c.globalAlpha = glow; oval(c, 50 + s * 8.6, 45.6, 2.7, 2.7, color); oval(c, 50 + s * 8.6, 45.6, 1.1, 1.1, '#fff2d8'); c.globalAlpha = 1; }
    poly(c, [[50, 51], [53, 57.4], [50, 56], [47, 57.4]], '#1a0d0b');
    c.fillStyle = '#1a0d0b'; c.fillRect(41, 61, 18, 2 + open * 6);
    for (let i = 0; i < 6; i++) { c.fillStyle = '#cfc4a2'; c.fillRect(41.6 + i * 2.9, 59.6, 2.3, 3.2); c.fillStyle = '#b8ab8a'; c.fillRect(42 + i * 2.8, 62.6 + open * 6, 2.1, 2.8); }
    line(c, [[57, 26], [60, 33], [57.6, 37]], '#5a4c3e', 0.9);
    c.restore();
    // Cracked glass and the rivets around it
    c.globalAlpha = 0.6; line(c, [[72, 28], [63, 36], [66, 43], [57, 50]], '#e8f2f2', 0.8); line(c, [[63, 36], [54, 33]], '#e8f2f2', 0.6); line(c, [[66, 43], [76, 46]], '#e8f2f2', 0.6);
    c.globalAlpha = 0.22; blob(c, [[27, 38], [36, 24], [48, 20], [40, 29], [31, 45]], '#ffffff'); c.globalAlpha = 1;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2; oval(c, 50 + Math.cos(a) * 33.6, 48.4 + Math.sin(a) * 34.4, 1.5, 1.5, '#b3a994'); }
    c.restore();
}

export const FACES = Object.freeze({
    cole: { paint: (c, p) => human(c, COLE, p), noise: 0.05 },
    voss: { paint: (c, p) => human(c, VOSS, p), noise: 0.05 },
    rook: { paint: (c, p) => human(c, ROOK, p), noise: 0.12 },
    otto: { paint: (c, p) => human(c, OTTO, p), noise: 0.1 },
    archivist: { paint: (c, p, color) => shadow(c, p, color, 'hood'), noise: 0.3 },
    unknown: { paint: (c, p, color) => shadow(c, p, color, 'cap'), noise: 0.6 },
    signal: { paint: stahlmond, noise: 0.5 },
    ace: { paint: pilot, noise: 0.14 },
});
const MORE = new Map();
export const addFace = (key, face) => { MORE.set(key, face); };
export const brush = Object.freeze({ blob, poly, line, curve, oval, grad });
const known = key => MORE.get(key) ?? (Object.hasOwn(FACES, key) ? FACES[key] : null);
/** The face of a speaker { name, face? }: its own, COMMAND's, or a pilot behind a visor. */
export const faceOf = speaker => (known(speaker?.face ?? '') ? speaker.face : speaker?.name === 'COMMAND' ? 'cole' : 'ace');

/** When this face blinks: 0 open … 1 shut. Two sines with no common period, so it never looks like a metronome. */
const blinkAt = t => { const k = (t + Math.sin(t * 0.37) * 1.3) % 3.4; return k < 0.16 ? Math.sin((k / 0.16) * Math.PI) : 0; };

/**
 * Paint one frame.
 * @param {CanvasRenderingContext2D} c
 * @param {string} face a FACES key
 * @param {object} o
 * @param {number} o.t seconds
 * @param {number} o.open how far the mouth is open, 0 … 1
 * @param {string} [o.mood] a MOODS key
 * @param {string} o.color the speaker's colour
 * @param {number} [o.burst] extra static, 0 … 1 (a channel opening)
 * @param {boolean} [o.still] reduced motion: no sway, no flicker
 */
export function drawPortrait(c, face, { t, open, mood = 'calm', color, burst = 0, still = false }) {
    const f = known(face) ?? FACES.ace, { width, height } = c.canvas, noise = Math.min(1, f.noise + burst);
    const k = still ? 0 : 1;
    c.setTransform(width / PORTRAIT.w, 0, 0, height / PORTRAIT.h, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = grad(c, 0, 0, 0, 116, `color-mix(in srgb, ${color} 34%, #06121a)`, '#050a10'); c.fillRect(0, 0, 100, 116);
    c.globalAlpha = 0.14; for (let i = 0; i < 7; i++) { line(c, [[i * 18 - 4, 0], [i * 18 - 4, 116]], color, 0.5); line(c, [[0, i * 18 + 4], [100, i * 18 + 4]], color, 0.5); } c.globalAlpha = 1;
    const p = {
        t, open, m: MOODS[mood] ?? MOODS.calm, blink: still ? 0 : blinkAt(t),
        dx: k * (Math.sin(t * 0.9) * 1.6 + Math.sin(t * 2.3) * 0.7), dy: k * (Math.sin(t * 1.4) * 0.7 - open * 0.8), look: k * Math.sin(t * 0.53) * 0.8,
    };
    c.save(); c.translate(0, k * Math.sin(t * 1.6) * 0.5); f.paint(c, p, color); c.restore();
    // The screen: scan lines, a slow bright band, and static that tears the picture when the signal is bad
    c.fillStyle = 'rgba(0, 0, 0, 0.17)'; for (let y = 0; y < 116; y += 2.6) c.fillRect(0, y, 100, 1);
    if (k) { const y = (t * 34) % 150 - 20; c.fillStyle = grad(c, 0, y, 0, y + 18, 'rgba(255,255,255,0)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0)'); c.fillRect(0, y, 100, 18); }
    if (k && noise > 0.08) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        const tears = fxRandom() < noise ? 1 + Math.floor(noise * 4) : 0;
        for (let i = 0; i < tears; i++) { const h = Math.max(2, Math.floor(height * (0.02 + fxRandom() * 0.07))), y = Math.floor(fxRandom() * (height - h)); c.drawImage(c.canvas, 0, y, width, h, Math.round((fxRandom() - 0.5) * width * 0.22 * noise), y, width, h); }
        c.setTransform(width / PORTRAIT.w, 0, 0, height / PORTRAIT.h, 0, 0);
        for (let i = 0; i < noise * 90; i++) { c.fillStyle = fxRandom() < 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.4)'; c.fillRect(fxRandom() * 100, fxRandom() * 116, 1 + fxRandom() * 5 * noise, 0.9); }
    }
    const v = c.createRadialGradient(50, 54, 36, 50, 58, 82); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = v; c.fillRect(0, 0, 100, 116);
}
