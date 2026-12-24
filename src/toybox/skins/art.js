/**
 * The pictures of the high fantasy skins (skins/index.js), drawn here in code: no image files and nobody else's art.
 *
 *   draw(look)   → [name, canvas] one after the other, for one look: frame (nine-slice, 40 of 200 px a corner), tl tr bl br (what grows on a corner),
 *                crest, ring (round the radar), panel (a tile), btn and btnon (nine-slice, 24 of 120 × 60)
 *   icon(kind)   → canvas, a weapon's picture: acid, boulder, spear, shriek, bolt, barrel, hammer, cry
 *
 * A look (LOOKS in index.js): { strands, bark: [hue, saturation], tones: [dark, light], thorns, iron, torn (jagged leaves), tip: the colour at a leaf's
 * tip, leaves: [[h, s, l] × 4], gem: [h, s, l], panel: colour, plate: [top, bottom], lit: [top, bottom] of a button, glow }.
 * Every number comes from a dice of its own, so the page's seeded Math.random is left alone.
 */
const TAU = Math.PI * 2, DENSITY = 2; // canvas pixels per unit: the pictures are shown smaller than they are drawn
let seed = 1;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const range = (a, b) => a + (b - a) * rnd(), pick = list => list[Math.floor(rnd() * list.length)];
const hsl = (h, s, l, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;
function sheet(w, h, k = DENSITY) {
    const c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
    const g = c.getContext('2d'); g.scale(k, k);
    return [c, g];
}
function disc(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
function sweep(g, x0, y0, x1, y1, ...stops) {
    const fill = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => fill.addColorStop(at, color));
    return fill;
}

// --- What grows ------------------------------------------------------------------------------------------------------
/** A leaf from its stalk at (x, y), `long` in the direction `a`: lit from above, with its veins. */
function leaf(g, look, x, y, long, a, [h, s, l]) {
    const wide = long * (look.torn ? 0.3 : 0.33), shape = new Path2D();
    g.save(); g.translate(x, y); g.rotate(a);
    shape.moveTo(0, 0);
    if (look.torn) {
        const TEETH = 5, half = t => wide * Math.sin(Math.PI * t * 0.95);
        for (let i = 1; i <= TEETH; i++) { const t = i / TEETH; shape.lineTo(long * (t - 0.09), -half(t) * 1.12); shape.lineTo(long * (t - 0.03), -half(t) * 0.72); }
        shape.lineTo(long, 0);
        for (let i = TEETH; i >= 1; i--) { const t = i / TEETH; shape.lineTo(long * (t - 0.03), half(t) * 0.72); shape.lineTo(long * (t - 0.09), half(t) * 1.12); }
    } else {
        shape.bezierCurveTo(long * 0.22, -wide * 1.25, long * 0.68, -wide * 1.1, long, 0);
        shape.bezierCurveTo(long * 0.68, wide * 1.1, long * 0.22, wide * 1.25, 0, 0);
    }
    shape.closePath();
    g.shadowColor = 'rgba(0, 0, 0, 0.6)'; g.shadowBlur = 3 * DENSITY; g.shadowOffsetY = 2 * DENSITY;
    g.fillStyle = sweep(g, 0, -wide, 0, wide, [0, hsl(h, s, l + 20)], [0.48, hsl(h, s, l + 5)], [0.52, hsl(h, s, l - 7)], [1, hsl(h, s, l - 12)]);
    g.fill(shape); g.shadowColor = 'transparent';
    g.save(); g.clip(shape); g.lineWidth = 0.7;
    for (let i = 1; i < 7; i++) for (const side of [-1, 1]) {
        const at = i / 7.5 * long;
        g.beginPath(); g.moveTo(at, 0); g.quadraticCurveTo(at + long * 0.1, side * wide * 0.5, at + long * 0.2, side * wide);
        g.strokeStyle = hsl(h, s, side < 0 ? l + 30 : l + 8, 0.5); g.stroke();
    }
    g.fillStyle = sweep(g, 0, 0, long, 0, [0, 'rgba(0, 0, 0, 0.35)'], [0.35, 'rgba(0, 0, 0, 0)'], [1, look.tip ?? hsl(h + 18, s, l + 32, 0.45)]);
    g.fillRect(0, -wide * 1.3, long, wide * 2.6);
    g.restore();
    g.strokeStyle = hsl(h, s, l + 34, 0.85); g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(long * 0.95, 0); g.stroke();
    g.strokeStyle = hsl(h, s + 5, Math.max(4, l - 20), 0.9); g.lineWidth = 0.8; g.stroke(shape);
    g.restore();
}
/** A branch through `points` [x, y, radius], close together: four coats of discs make a lit round one. */
function branch(g, look, points, thorns = 0, hue = 0) {
    const h = look.bark[0] + hue, s = look.bark[1], [lo, hi] = look.tones;
    const coats = [
        r => [r + 1.3, 0, 0, () => 'rgba(3, 3, 6, 0.9)'],
        r => [r, 0, 0, () => hsl(h, s, lo)],
        r => [r * 0.68, -r * 0.18, -r * 0.25, i => hsl(h, s, (lo + hi) / 2 + 6 * Math.sin(i * 0.9))],
        r => [r * 0.26, -r * 0.32, -r * 0.42, i => hsl(h, s + 6, hi + 8 * Math.sin(i * 1.7), 0.8)],
    ];
    for (const coat of coats) points.forEach(([x, y, r], i) => { const [size, dx, dy, color] = coat(r); g.fillStyle = color(i); disc(g, x + dx, y + dy, Math.max(0.2, size)); g.fill(); });
    if (!thorns) return;
    g.fillStyle = hsl(h, s, hi - 6); g.strokeStyle = 'rgba(3, 3, 6, 0.9)'; g.lineWidth = 0.9;
    for (let i = thorns; i < points.length - 2; i += thorns) {
        const [x, y, r] = points[i], [nx, ny] = points[i + 2], a = Math.atan2(ny - y, nx - x) + (i / thorns % 2 ? 1 : -1) * 1.25, tall = r * 3.3 + 3, bx = Math.cos(a + 1.5) * r * 0.8, by = Math.sin(a + 1.5) * r * 0.8;
        g.beginPath(); g.moveTo(x + bx, y + by); g.lineTo(x + Math.cos(a) * tall, y + Math.sin(a) * tall); g.lineTo(x - bx, y - by); g.closePath(); g.fill(); g.stroke();
    }
}
/** A stone in a gold setting. */
function gem(g, x, y, r, [h, s, l]) {
    const light = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    light.addColorStop(0, '#fff'); light.addColorStop(0.3, hsl(h, s, l + 8)); light.addColorStop(1, hsl(h, s, l * 0.38));
    g.save(); g.shadowColor = hsl(h, s, l); g.shadowBlur = 9 * DENSITY; g.fillStyle = light; disc(g, x, y, r); g.fill(); g.restore();
    disc(g, x, y, r * 1.12); g.lineWidth = r * 0.34; g.strokeStyle = '#0b0908'; g.stroke();
    g.lineWidth = r * 0.2; g.strokeStyle = sweep(g, x - r, y - r, x + r, y + r, [0, '#f1dfae'], [0.5, '#8a6a34'], [1, '#3b2a14']); g.stroke();
}
/** Strands wound round each other along a closed line. at(u) → [x, y, normal x, normal y]; `per`: one turn of the strands. */
function wound(g, look, at, total, { per, step, swing, thick }) {
    const pieces = [], RUN = 20;
    for (let k = 0; k < look.strands; k++) {
        const line = [];
        for (let u = 0; u < total; u += step) {
            const turn = u / per * TAU + k * TAU / look.strands, [x, y, nx, ny] = at(u), off = swing * Math.sin(turn);
            line.push([x + nx * off, y + ny * off, thick * (1 + 0.16 * Math.sin(turn * 2 + k)), Math.cos(turn)]);
        }
        for (let i = 0; i < line.length; i += RUN - 1) { const run = line.slice(i, i + RUN + 1); pieces.push({ run, up: run.reduce((sum, p) => sum + p[3], 0), k }); }
    }
    pieces.sort((a, b) => a.up - b.up); // the strand behind first
    for (const { run, k } of pieces) branch(g, look, run, look.thorns, k * 10);
}
/** The dark band under the strands; of iron, with its two edges, where the look has it. */
function band(g, look, wide) {
    g.lineWidth = wide; g.strokeStyle = '#070508'; g.stroke();
    if (look.iron) for (const [w, color] of [[wide - 2, '#3a3433'], [wide - 4, '#231e1e'], [1.4, '#6d6260']]) { g.lineWidth = w; g.strokeStyle = color; g.stroke(); }
}

// --- The pictures ----------------------------------------------------------------------------------------------------
function frame(look) {
    const SIZE = 200, CORNER = 40, EDGE = 17, TURN = 60, bend = CORNER - EDGE, side = SIZE - 2 * CORNER, [c, g] = sheet(SIZE, SIZE);
    // Along the four sides, and round each corner in one whole turn of the strands: so the sides can be tiled
    const at = u => {
        const corner = Math.floor(u / (side + TURN)), v = u - corner * (side + TURN); let p;
        if (v < side) p = [CORNER + v, EDGE, 0, -1];
        else { const a = (v - side) / TURN * Math.PI / 2; p = [SIZE - CORNER + bend * Math.sin(a), CORNER - bend * Math.cos(a), Math.sin(a), -Math.cos(a)]; }
        for (let i = 0; i < corner % 4; i++) p = [SIZE - p[1], p[0], -p[3], p[2]];
        return p;
    };
    const total = 4 * (side + TURN);
    g.beginPath(); g.roundRect(EDGE, EDGE, SIZE - 2 * EDGE, SIZE - 2 * EDGE, bend); band(g, look, look.iron ? 15 : 9);
    if (look.iron) for (let u = 15; u < total; u += 30) { const [x, y] = at(u); g.fillStyle = '#0a0808'; disc(g, x, y, 3); g.fill(); g.fillStyle = '#8d8078'; disc(g, x - 0.6, y - 0.7, 1.7); g.fill(); }
    wound(g, look, at, total, { per: TURN, step: 0.8, swing: look.iron ? 7.4 : 5.5, thick: look.iron ? 2.85 : 4.6 });
    return c;
}
function corner(look) {
    const [c, g] = sheet(170, 170), O = 52; seed = look.torn ? 5 : 11;
    const vine = (a, long, bend, thick) => { const line = []; let x = O, y = O; for (let i = 0; i < long; i++) { a += bend * (0.4 + i / long * 1.8); x += Math.cos(a); y += Math.sin(a); line.push([x, y, Math.max(0.7, thick * (1 - i / long))]); } return line; };
    const vines = [vine(-0.25, 95, 0.009, 5), vine(1.82, 95, -0.009, 5), vine(-1.9, 44, -0.045, 3.6), vine(3.5, 44, 0.045, 3.6)], leaves = [];
    for (const v of vines) branch(g, look, v, look.thorns && 10);
    for (const v of vines.slice(0, 2)) for (let i = 16; i < 92; i += look.torn ? 19 : 12) {
        const [x, y] = v[i], [nx, ny] = v[i + 2];
        leaves.push([x, y, (look.torn ? 26 : 30) * (1.05 - i / 170) * range(0.85, 1.15), Math.atan2(ny - y, nx - x) + (leaves.length % 2 ? 1 : -1) * range(0.45, 0.95)]);
    }
    for (let i = -3; i <= 3; i++) { const a = Math.PI * 1.25 + i * 0.46; leaves.push([O + Math.cos(a) * 7, O + Math.sin(a) * 7, (look.torn ? 35 : 43) * (1 - 0.07 * Math.abs(i)) * range(0.9, 1.08), a + range(-0.12, 0.12)]); }
    for (let i = -2; i <= 2; i++) { const a = Math.PI * 0.25 + i * 0.62; leaves.push([O + Math.cos(a) * 6, O + Math.sin(a) * 6, range(22, 29), a]); }
    for (const [x, y, long, a] of leaves) leaf(g, look, x, y, long, a, pick(look.leaves));
    gem(g, O, O, 10, look.gem);
    return c;
}
function flipped(from, x, y) {
    const c = document.createElement('canvas'); c.width = from.width; c.height = from.height;
    const g = c.getContext('2d'); g.translate(x ? c.width : 0, y ? c.height : 0); g.scale(x ? -1 : 1, y ? -1 : 1); g.drawImage(from, 0, 0);
    return c;
}
function crest(look) {
    const [c, g] = sheet(260, 96), X = 130, Y = 54; seed = 3;
    for (const side of [-1, 1]) {
        const line = Array.from({ length: 112 }, (_, i) => [X + side * i, Y + 10 * Math.sin(i / 112 * Math.PI * 1.6) - i * 0.05, Math.max(0.8, 5.4 * (1 - i / 118))]);
        branch(g, look, line, look.thorns && 11);
        for (let i = 14, n = 0; i < 108; i += look.torn ? 17 : 11, n++) leaf(g, look, line[i][0], line[i][1], (look.torn ? 26 : 31) * (1.1 - i / 150) * range(0.9, 1.1), (side > 0 ? 0 : Math.PI) + side * (n % 2 ? -1 : 0.9) * range(0.4, 0.8), pick(look.leaves));
    }
    for (let i = -2; i <= 2; i++) leaf(g, look, X, Y, i ? 42 - 4 * Math.abs(i) : 50, -Math.PI / 2 + i * 0.52, look.leaves[(i + 2) % 4]);
    gem(g, X, Y, 13, look.gem);
    return c;
}
function ring(look) {
    const [c, g] = sheet(360, 360), O = 180, R = 146; seed = 9;
    disc(g, O, O, R); band(g, look, 16);
    wound(g, look, a => [O + Math.cos(a) * R, O + Math.sin(a) * R, Math.cos(a), Math.sin(a)], TAU, { per: TAU / 18, step: 0.0055, swing: 6, thick: look.iron ? 3 : 4.8 });
    const four = [[-2.36, 1], [-0.78, 0.8], [2.36, 0.8], [0.78, 1]];
    for (const [middle, size] of four) for (let i = -4; i <= 4; i++) for (const out of i % 2 ? [1] : [-1, 1]) {
        const a = middle + i * 0.085;
        leaf(g, look, O + Math.cos(a) * (R + out * 3), O + Math.sin(a) * (R + out * 3), (out > 0 ? 31 : 21) * size * (1 - 0.09 * Math.abs(i)), a + (out < 0 ? Math.PI : 0) + i * 0.16, pick(look.leaves));
    }
    for (const [a] of four) gem(g, O + Math.cos(a) * R, O + Math.sin(a) * R, 8, look.gem);
    return c;
}
/** The grain of dark wood; it tiles. */
function panel(look) {
    const SIZE = 256, [c, g] = sheet(SIZE, SIZE, 1); seed = 21;
    g.fillStyle = look.panel; g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 260; i++) {
        const x = range(0, SIZE), y = range(0, SIZE), long = range(20, 90), bend = range(-3, 3);
        g.strokeStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.022)' : 'rgba(0, 0, 0, 0.2)'; g.lineWidth = range(0.5, 2);
        for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.bezierCurveTo(x + dx + bend, y + dy + long * 0.3, x + dx + 3, y + dy + long * 0.6, x + dx, y + dy + long); g.stroke(); }
    }
    return c;
}
function button(look, lit) {
    const W = 120, H = 60, [c, g] = sheet(W, H);
    const plate = (i, cut) => { g.beginPath(); [[i + cut, i], [W - i - cut, i], [W - i, i + cut], [W - i, H - i - cut], [W - i - cut, H - i], [i + cut, H - i], [i, H - i - cut], [i, i + cut]].forEach(p => g.lineTo(...p)); g.closePath(); };
    plate(6, 9); g.shadowColor = lit ? look.glow : 'rgba(0, 0, 0, 0.8)'; g.shadowBlur = (lit ? 7 : 3) * DENSITY; g.fillStyle = '#070508'; g.fill(); g.shadowColor = 'transparent';
    plate(7.5, 8.5); g.fillStyle = sweep(g, 0, 6, 0, 54, [0, lit ? '#ffe9ad' : '#a98c58'], [0.5, lit ? '#b98d42' : '#5e4a2a'], [1, '#2d2010']); g.fill();
    plate(10.5, 7); g.fillStyle = '#050406'; g.fill();
    const [top, bottom] = lit ? look.lit : look.plate;
    plate(11.8, 6.4); g.fillStyle = sweep(g, 0, 11, 0, 49, [0, top], [1, bottom]); g.fill();
    g.save(); g.clip(); g.fillStyle = 'rgba(255, 255, 255, 0.09)'; g.fillRect(0, 11, W, 2); g.restore();
    return c;
}
export function* draw(look) {
    yield ['panel', panel(look)]; yield ['btn', button(look, false)]; yield ['btnon', button(look, true)]; yield ['frame', frame(look)];
    const tl = corner(look);
    yield ['tl', tl]; yield ['tr', flipped(tl, 1, 0)]; yield ['bl', flipped(tl, 0, 1)]; yield ['br', flipped(tl, 1, 1)];
    yield ['crest', crest(look)]; yield ['ring', ring(look)];
}

// --- Weapons ---------------------------------------------------------------------------------------------------------
/** A line with a dark edge. */
function line(g, wide, color, path) {
    g.lineCap = g.lineJoin = 'round'; g.beginPath(); path();
    g.lineWidth = wide + 3; g.strokeStyle = 'rgba(0, 0, 0, 0.75)'; g.stroke(); g.lineWidth = wide; g.strokeStyle = color; g.stroke();
}
const poly = (g, points) => { g.beginPath(); points.forEach(p => g.lineTo(...p)); };
const glow = (g, color, blur) => { g.shadowColor = color; g.shadowBlur = blur * DENSITY; };
function blade(g, long, half, light) {
    g.save(); g.translate(45, 19); g.rotate(-Math.PI / 4); glow(g, light, 5);
    g.fillStyle = sweep(g, 0, -8, 0, 8, [0, '#fff'], [0.5, '#b9c6d6'], [0.52, '#5f6e82'], [1, '#39465a']);
    poly(g, [[-6, 0], [0, -half], [long, 0], [0, half]]); g.closePath(); g.fill(); g.restore();
}
/** A head with its jaws open, and what comes out of them. */
function voice(g, outline, [top, bottom], [ex, ey], eye, color) {
    glow(g, color, 5);
    for (let i = 0; i < 3; i++) { g.globalAlpha = 0.95 - i * 0.27; line(g, 3.4 - i * 0.6, color, () => g.arc(30, 36, 17 + i * 7.5, -0.55, 0.6)); }
    g.globalAlpha = 1; glow(g, '#000', 3); const head = new Path2D(outline);
    g.fillStyle = sweep(g, 0, 8, 0, 60, [0, top], [1, bottom]); g.fill(head); g.shadowColor = 'transparent'; g.strokeStyle = '#0b0605'; g.lineWidth = 1.6; g.stroke(head);
    g.fillStyle = eye; g.beginPath(); g.ellipse(ex, ey, 3.2, 2, 0.4, 0, TAU); g.fill();
}
const ICONS = {
    acid: ['#3f6a1c', '#0c1606', g => {
        glow(g, '#b6ff3a', 8);
        for (const [x, y, r] of [[25, 36, 13], [42, 25, 8], [48, 42, 5.5], [15, 18, 4], [31, 14, 3.5]]) {
            const drop = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
            drop.addColorStop(0, '#fbffd0'); drop.addColorStop(0.4, '#b7f23c'); drop.addColorStop(1, '#3d7a10'); g.fillStyle = drop; disc(g, x, y, r); g.fill();
        }
        g.beginPath(); g.moveTo(19, 45); g.quadraticCurveTo(22, 60, 25, 60); g.quadraticCurveTo(28, 60, 30, 46); g.fillStyle = '#7fc424'; g.fill();
    }],
    boulder: ['#6a5240', '#150e0a', g => {
        g.strokeStyle = 'rgba(255, 220, 170, 0.35)'; g.lineWidth = 2; for (const x of [18, 32, 46]) { poly(g, [[x, 3], [x, 14]]); g.stroke(); }
        poly(g, [[14, 36], [20, 21], [35, 16], [49, 24], [52, 41], [42, 54], [25, 55]]); g.closePath();
        glow(g, '#000', 5); g.fillStyle = sweep(g, 14, 14, 50, 56, [0, '#d9c9b4'], [0.5, '#84705f'], [1, '#33281f']); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#120c08'; g.stroke();
        g.strokeStyle = 'rgba(20, 12, 8, 0.7)'; g.lineWidth = 1.6; for (const edge of [[[35, 16], [33, 33], [14, 36]], [[33, 33], [42, 54]], [[33, 33], [52, 41]]]) { poly(g, edge); g.stroke(); }
    }],
    spear: ['#3b4a63', '#0a0e16', g => {
        line(g, 4.4, '#8b6a48', () => { g.moveTo(11, 53); g.lineTo(44, 20); }); blade(g, 20, 8, '#ffd9a0');
        line(g, 2.4, '#a02c1c', () => { g.moveTo(35, 30); g.quadraticCurveTo(28, 24, 22, 28); g.moveTo(37, 32); g.quadraticCurveTo(40, 40, 34, 44); });
    }],
    shriek: ['#7a2f22', '#16060a', g => voice(g, 'M2 62 C4 44 6 34 12 28 L3 13 L18 22 L12 6 L26 21 C34 22 40 25 47 32 L44 34 L41 31 L39 36 L35 32 L32 37 L27 34 L24 39 L34 43 L36 39 L39 45 L43 43 C40 50 32 52 25 50 C20 54 19 58 20 62 Z', ['#a8948a', '#2c1e1c'], [25, 27], '#ff5a1a', '#ffb27a')],
    bolt: ['#3d5b74', '#0a121c', g => {
        line(g, 3.4, '#c9a56a', () => { g.moveTo(11, 53); g.lineTo(44, 20); }); blade(g, 14, 6, '#cfeaff');
        for (const o of [0, 5, 10]) line(g, 2, '#e8eef6', () => { g.moveTo(8 + o, 46 - o); g.lineTo(14 + o, 50 - o); g.lineTo(18 + o, 56 - o); });
    }],
    hammer: ['#3a4fa0', '#0a0c22', g => {
        line(g, 4.6, '#8a6238', () => { g.moveTo(15, 52); g.lineTo(38, 27); });
        g.save(); g.translate(41, 24); g.rotate(0.83); glow(g, '#8fb4ff', 7); g.fillStyle = sweep(g, 0, -10, 0, 10, [0, '#f4f8ff'], [0.5, '#8fa3c8'], [1, '#36456e']); g.beginPath(); g.roundRect(-16, -9.5, 32, 19, 3); g.fill(); g.restore();
        line(g, 1.8, '#dff0ff', () => { g.moveTo(52, 40); g.lineTo(47, 46); g.lineTo(53, 48); g.lineTo(46, 57); });
    }],
    barrel: ['#8a4414', '#1a0a04', g => {
        g.beginPath(); g.moveTo(20, 24); g.quadraticCurveTo(13, 40, 20, 56); g.lineTo(44, 56); g.quadraticCurveTo(51, 40, 44, 24); g.closePath(); g.fillStyle = sweep(g, 16, 0, 48, 0, [0, '#4a2a12'], [0.35, '#c98a4a'], [1, '#3b1f0c']); g.fill();
        line(g, 2.6, '#8f98a5', () => { g.moveTo(18, 32); g.lineTo(46, 32); g.moveTo(18, 48); g.lineTo(46, 48); }); glow(g, '#ff8a20', 7);
        for (const [s, color] of [[1, '#ff8a20'], [0.6, '#ffe08a']]) { g.fillStyle = color; g.beginPath(); g.moveTo(32 - 11 * s, 25); g.quadraticCurveTo(32 - 13 * s, 12, 32 - 2 * s, 25 - 23 * s); g.quadraticCurveTo(32 + 2 * s, 14, 32 + 10 * s, 15); g.quadraticCurveTo(32 + 12 * s, 25, 32, 27); g.fill(); }
    }],
    cry: ['#2f7a74', '#05161a', g => voice(g, 'M2 62 C2 42 5 30 11 22 L6 11 L17 17 C26 13 36 18 40 23 C47 24 50 30 47 37 C44 32 38 32 30 34 L27 38 C33 39 37 41 39 46 C33 47 28 47 25 46 C24 52 26 56 29 62 Z', ['#fff4d8', '#a5793c'], [27, 25], '#1a1208', '#b8fff2')],
};
export function icon(kind) {
    const [inner, outer, paint] = ICONS[kind], [c, g] = sheet(64, 64), ground = g.createRadialGradient(32, 24, 4, 32, 32, 44);
    ground.addColorStop(0, inner); ground.addColorStop(1, outer); g.fillStyle = ground; g.fillRect(0, 0, 64, 64);
    g.save(); paint(g); g.restore();
    g.fillStyle = sweep(g, 0, 0, 64, 64, [0, 'rgba(255, 255, 255, 0.2)'], [0.4, 'rgba(255, 255, 255, 0)'], [1, 'rgba(0, 0, 0, 0.4)']); g.fillRect(0, 0, 64, 64);
    return c;
}
