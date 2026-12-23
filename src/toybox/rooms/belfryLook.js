/**
 * The church tower's loft as it stands: a star vault in blue and gold over three bays, stained glass, the tower clock on its iron
 * frame, and what has been carried up here in five hundred years. What moves in the mission is in belfryModels.js; the solids
 * and the measures both follow are in belfryMap.js.
 *
 *   buildBelfry   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom. In group.userData:
 *                 `clean(i, k)` how clear window i is, 0 (dusty) … 1; `noon(k)` how much day falls through the open shutters
 *
 * The coloured light is painted, not computed: no lamp is added. The glass shines by itself (one mesh), and what the sun throws
 * through it on the floor is the same picture once more, small and soft (one mesh). The shafts in the air are one more, and
 * are left out at the lowest graphics level: large transparent sheets are what costs a weak machine most.
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { onQualityChange, quality } from '../../core/quality.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, canvasTexture, contactShadows, cushion, cyl, glows, groundShade, inside, put, sheet, speckle, star, stream, surface, tube } from '../../world/roomKit.js';
import { GLASS, LOFT, NAVE, WINDOWS, arch, reach } from './belfryMap.js';

const TAU = Math.PI * 2, F = groundLevel, RISE = NAVE.top - NAVE.spring, H = NAVE.top;
const STONE = 0xb9a988, PALE = 0xcdbf9f, GOLD = 0xe2b045, OAK = 0x7d5533, DARK = 0x46301f, IRON = 0x3a3d44, BRASS = 0xcfa04a, RED = 0xa8342c, BLUE = 0x2c4f94, WAX = 0xf4ead0, TIN = 0xb9bfc6;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n), front = { rx: Math.PI / 2 };
const vault = u => NAVE.spring + RISE * arch(u);

// --- Painted surfaces ---
const blocks = () => canvasTexture(1024, 700, (ctx, w, h) => { // dressed limestone, a painted band low down
    const r = stream(3); ctx.fillStyle = '#a3967c'; ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 20; j++) for (let x = -(j % 2) * 44 - r(0, 20); x < w; ) { const l = r(66, 112); ctx.fillStyle = `hsl(${r(36, 43)}, ${r(18, 28)}%, ${r(69, 78)}%)`; ctx.fillRect(x + 1.5, j * 35 + 1.5, l - 3, 32); ctx.fillStyle = 'rgba(255,250,232,0.3)'; ctx.fillRect(x + 1.5, j * 35 + 1.5, l - 3, 2); x += l; }
    speckle(ctx, w, h, r, 5000, ['rgba(90,74,48,0.14)', 'rgba(255,250,230,0.14)'], 0.6, 2.2);
    for (let i = 0; i < 16; i++) { const x = r(0, w), g = ctx.createLinearGradient(0, 0, 0, r(120, 330)); g.addColorStop(0, 'rgba(70,66,56,0.22)'); g.addColorStop(1, 'rgba(70,66,56,0)'); ctx.fillStyle = g; ctx.fillRect(x, 0, r(8, 40), 330); }
});
const planks = () => canvasTexture(1024, 1024, (ctx, w, h) => {
    const r = stream(8); ctx.fillStyle = '#2e2015'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) for (let y = -r(0, 300); y < h; ) { const l = r(260, 520), x = i * w / 16; ctx.fillStyle = `hsl(${r(25, 32)}, ${r(24, 34)}%, ${r(35, 46)}%)`; ctx.fillRect(x + 1.4, y, w / 16 - 2.8, l - 3); ctx.strokeStyle = 'rgba(38,24,12,0.3)'; for (let k = 0; k < 5; k++) { const gx = x + r(5, 58); ctx.beginPath(); ctx.moveTo(gx, y); ctx.bezierCurveTo(gx + r(-6, 6), y + l / 3, gx + r(-6, 6), y + l * 0.66, gx, y + l - 4); ctx.stroke(); } ctx.fillStyle = 'rgba(20,14,10,0.7)'; for (const u of [12, 50]) { ctx.beginPath(); ctx.arc(x + u, y + 9, 2, 0, TAU); ctx.fill(); } y += l; }
    speckle(ctx, w, h, r, 2600, ['rgba(222,206,176,0.12)', 'rgba(20,12,6,0.16)'], 0.8, 3); // dust
});
const heaven = () => { const t = canvasTexture(256, 256, (ctx, w, h) => { const r = stream(5); ctx.fillStyle = '#27488f'; ctx.fillRect(0, 0, w, h); speckle(ctx, w, h, r, 700, ['rgba(120,160,230,0.10)', 'rgba(10,20,60,0.12)'], 2, 9); ctx.fillStyle = '#f0c452'; for (const [x, y, q] of [[64, 64, 15], [192, 192, 15], [192, 60, 7], [62, 190, 7], [128, 126, 5]]) star(ctx, x, y, q); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

const PALETTES = [['#b3202c', '#e2a32c', '#1f4f9e', '#f3e3b0'], ['#1c4aa8', '#58a4dc', '#c62f3a', '#f5e6b4'], ['#1c7a48', '#e0b83a', '#2659a6', '#eef0c0'], ['#d9821e', '#f0c840', '#a82432', '#fdf0c4'], ['#6a2f92', '#c04c8e', '#2a70b8', '#f6e4c8']];
/** What each window tells, one above the other, in the simplest lines: a child has to see it from below. */
const TALES = {
    bell(c) { c.beginPath(); c.moveTo(-20, 18); c.quadraticCurveTo(-13, 8, -12, -8); c.quadraticCurveTo(-10, -22, 0, -22); c.quadraticCurveTo(10, -22, 12, -8); c.quadraticCurveTo(13, 8, 20, 18); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 22, 5, 0, TAU); c.fill(); c.stroke(); },
    dove(c) { c.beginPath(); c.moveTo(-24, 2); c.quadraticCurveTo(-8, 14, 12, 4); c.lineTo(24, -2); c.lineTo(14, -8); c.quadraticCurveTo(6, -10, 2, -2); c.lineTo(-8, -22); c.lineTo(-10, -2); c.closePath(); c.fill(); c.stroke(); },
    sun(c) { for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * TAU / 12); c.beginPath(); c.moveTo(-4, -12); c.lineTo(0, -26); c.lineTo(4, -12); c.closePath(); c.fill(); c.stroke(); c.restore(); } c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill(); c.stroke(); },
    ship(c) { c.beginPath(); c.moveTo(-24, 6); c.lineTo(24, 6); c.lineTo(14, 20); c.lineTo(-14, 20); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-2, 2); c.lineTo(-2, -26); c.lineTo(20, 2); c.closePath(); c.fill(); c.stroke(); },
    wheat(c) { for (const a of [-0.45, 0, 0.45]) { c.save(); c.translate(0, 24); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -40); c.stroke(); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 4, -20 - i * 6, 3, 5, s * 0.5, 0, TAU); c.fill(); } c.restore(); } },
    rose(c) { for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(Math.cos(i * TAU / 6) * 13, Math.sin(i * TAU / 6) * 13, 9, 0, TAU); c.fill(); c.stroke(); } c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill(); c.stroke(); },
    fish(c) { c.beginPath(); c.moveTo(24, 0); c.quadraticCurveTo(4, -20, -12, 0); c.lineTo(-26, -11); c.lineTo(-26, 11); c.lineTo(-12, 0); c.quadraticCurveTo(4, 20, 24, 0); c.fill(); c.stroke(); },
    key(c) { c.beginPath(); c.arc(0, -14, 10, 0, TAU); c.arc(0, -14, 4, 0, TAU, true); c.fill(); c.stroke(); c.fillRect(-3, -4, 6, 30); c.fillRect(3, 14, 9, 5); c.fillRect(3, 21, 9, 5); },
};
const STORIES = [['bell', 'dove', 'sun'], ['ship', 'fish', 'sun'], ['wheat', 'dove', 'rose'], ['key', 'sun', 'bell'], ['rose', 'fish', 'wheat']];
/** All five lancets side by side: lead lines, diamonds, a border, and three medallions in each. */
const glassAtlas = () => canvasTexture(1280, 712, (ctx, w, h) => WINDOWS.forEach((_, i) => {
    const r = stream(20 + i), [A, B, C, L] = PALETTES[i], W = w / 5, tone = (c, k) => { ctx.globalAlpha = k; ctx.fillStyle = c; };
    ctx.save(); ctx.beginPath(); ctx.rect(i * W, 0, W, h); ctx.clip(); ctx.translate(i * W, 0); ctx.fillStyle = '#0c0a10'; ctx.fillRect(0, 0, W, h);
    for (let y = -1; y < 25; y++) for (let x = -1; x < 9; x++) { tone([A, A, C, B][(x * 3 + y * 5 + (r() > 0.7 ? 1 : 0) + 40) % 4], r(0.66, 1)); const cx = x * 32 + (y % 2) * 16 + 16, cy = y * 30; ctx.beginPath(); ctx.moveTo(cx, cy - 29); ctx.lineTo(cx + 15, cy); ctx.lineTo(cx, cy + 29); ctx.lineTo(cx - 15, cy); ctx.fill(); }
    for (let y = 0; y < 24; y++) for (const x of [2, W - 24]) { tone(y % 2 ? L : B, r(0.75, 1)); ctx.fillRect(x, y * 30 + 2, 22, 26); }
    ctx.globalAlpha = 1; STORIES[i].forEach((tale, k) => { const cy = 590 - k * 190, q = 78; ctx.fillStyle = '#0c0a10'; ctx.beginPath(); for (let n = 0; n < 4; n++) ctx.arc(W / 2 + Math.cos(n * TAU / 4) * 30, cy + Math.sin(n * TAU / 4) * 30, q - 22, 0, TAU); ctx.fill(); ctx.fillStyle = [C, A, B][k]; for (let n = 0; n < 4; n++) { ctx.beginPath(); ctx.arc(W / 2 + Math.cos(n * TAU / 4) * 30, cy + Math.sin(n * TAU / 4) * 30, q - 28, 0, TAU); ctx.fill(); }
        for (let n = 0; n < 16; n++) { ctx.strokeStyle = 'rgba(12,10,16,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(n * TAU / 16) * 40, cy + Math.sin(n * TAU / 16) * 40); ctx.lineTo(W / 2 + Math.cos(n * TAU / 16) * 74, cy + Math.sin(n * TAU / 16) * 74); ctx.stroke(); }
        ctx.save(); ctx.translate(W / 2, cy); ctx.scale(1.9, 1.9); ctx.fillStyle = L; ctx.strokeStyle = '#0c0a10'; ctx.lineWidth = 2.2; TALES[tale](ctx); ctx.restore(); });
    ctx.restore();
}));
const small = texture => canvasTexture(320, 178, (ctx, w, h) => { ctx.filter = 'blur(3px)'; ctx.drawImage(texture.image, 0, 0, w, h); }); // what is left of the picture on the floor
const roseGlass = () => canvasTexture(512, 512, (ctx, w) => {
    const C = w / 2, r = stream(66); ctx.fillStyle = '#0c0a10'; ctx.fillRect(0, 0, w, w); ctx.translate(C, C);
    for (let i = 0; i < 16; i++) for (const [a, b, c] of [[60, 130, i % 2 ? '#c42a36' : '#2458b4'], [136, 190, i % 2 ? '#e8b03a' : '#7a3a9c'], [196, 250, i % 2 ? '#2a72bc' : '#b82a40']]) { ctx.globalAlpha = r(0.8, 1); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, b, i / 16 * TAU + 0.02, (i + 1) / 16 * TAU - 0.02); ctx.arc(0, 0, a, (i + 1) / 16 * TAU - 0.03, i / 16 * TAU + 0.03, true); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#f6e2a0'; ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.fill(); ctx.fillStyle = '#c42a36'; star(ctx, 0, 0, 44);
    for (let i = 0; i < 8; i++) { ctx.fillStyle = '#f8efc8'; ctx.beginPath(); ctx.arc(Math.cos((i + 0.5) * TAU / 8) * 163, Math.sin((i + 0.5) * TAU / 8) * 163, 13, 0, TAU); ctx.fill(); }
});

/**
 * One mesh over all windows of `list`, each a lancet in rows, every point sent through `at(window, across, y)` → [x, y, z].
 * → { mesh, set(i, k) }: how bright its i-th window is.
 */
function panes(list, material, at, shade = () => 1) {
    const pos = [], uv = [], base = [], ranges = [], N = 16;
    for (const o of list) {
        const cell = WINDOWS.indexOf(o), from = base.length, row = j => { const y = GLASS.foot + (GLASS.head - GLASS.foot) * j / N, half = GLASS.w / 2 * (y > GLASS.spring ? reach((y - GLASS.spring) / (GLASS.head - GLASS.spring)) : 1); return [y, half]; };
        for (let j = 0; j < N; j++) {
            const [y0, a] = row(j), [y1, b] = row(j + 1);
            for (const [t, y] of [[-a, y0], [a, y0], [b, y1], [-a, y0], [b, y1], [-b, y1]]) { pos.push(...at(o, t, y)); uv.push(((cell < 0 ? 0 : cell) + 0.5 + t / GLASS.w) / 5, (y - GLASS.foot) / (GLASS.head - GLASS.foot)); base.push(shade(y)); }
        }
        ranges.push([from, base.length]);
    }
    return painted(pos, uv, base, ranges, material);
}
function painted(pos, uv, base, ranges, material) {
    const geo = new THREE.BufferGeometry(), color = new THREE.Float32BufferAttribute(base.flatMap(k => [k, k, k]), 3);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', color);
    return { mesh: new THREE.Mesh(geo, material), set(i, k) { if (!ranges[i]) return; for (let n = ranges[i][0]; n < ranges[i][1]; n++) color.setXYZ(n, base[n] * k, base[n] * k, base[n] * k); color.needsUpdate = true; } };
}
const light = (map, opacity) => new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });

function windows(group, stone) {
    const atlas = glassAtlas(), soft = small(atlas), sunny = WINDOWS.filter(o => o.sun), [sx, sy, sz] = [0.74, 0.62, -0.08], falls = (y, k = 1) => [-sx / sy * y * k, y * (1 - k), -sz / sy * y * k]; // where the sunbeam from the height y is after k of its way down
    const glass = panes(WINDOWS, new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, side: THREE.DoubleSide, fog: false }), (o, t, y) => [o.x - Math.sign(o.x) * 5, F + y, o.z + t]);
    const floor = panes(sunny, light(soft, 0.62), (o, t, y) => { const [x, , z] = falls(y); return [o.x + x, F + 1.4, o.z + t + z]; });
    // Shafts: four sheets a window, from a line on the glass down to the floor, fading on their way
    const pos = [], uv = [], base = [], ranges = [];
    for (const o of sunny) {
        const from = base.length, cell = WINDOWS.indexOf(o);
        for (const t of [-60, -20, 20, 60]) for (let j = 0; j < 8; j++) for (let n = 0; n < 5; n++) {
            const y = [0, 1].map(k => GLASS.foot + (GLASS.head - 60 - GLASS.foot) * (j + k) / 8);
            for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const k = (n + b) / 5, [x, h, z] = falls(y[a], k); pos.push(o.x - 6 + x, F + h, o.z + t + z); uv.push((cell + 0.5 + t / GLASS.w) / 5, (y[a] - GLASS.foot) / (GLASS.head - GLASS.foot)); base.push((1 - k) ** 1.3 * Math.sin((j + a) / 8 * Math.PI) ** 0.5); }
        }
        ranges.push([from, base.length]);
    }
    const shafts = painted(pos, uv, base, ranges, light(soft, 0.13)), airy = () => { shafts.mesh.visible = quality().shadows > 0; }; airy(); onQualityChange(airy);
    floor.mesh.renderOrder = 1; shafts.mesh.renderOrder = 3; group.add(glass.mesh, floor.mesh, shafts.mesh);
    group.userData.clean = (i, k) => { glass.set(i, 0.24 + 0.76 * k); const n = sunny.indexOf(WINDOWS[i]); floor.set(n, 0.1 + 0.9 * k); shafts.set(n, k); };
    // Stone round the glass: jambs, the pointed head, a mullion with its two small arches, the sill
    for (const { x, z } of WINDOWS) {
        const s = Math.sign(x), t = inside(stone, x - s * 4, 0, z, { ry: -s * Math.PI / 2 }), edge = (w, r, c, depth) => { const side = q => [[q * w, GLASS.foot - 6, 0], [q * w, GLASS.spring, 0], ...[0.25, 0.5, 0.75, 0.93].map(g => [q * w * reach(g), GLASS.spring + (GLASS.head - GLASS.spring) * g * (w / (GLASS.w / 2)), 0])]; t(tube([...side(-1), [0, GLASS.spring + (GLASS.head - GLASS.spring) * (w / (GLASS.w / 2)), 0], ...side(1).reverse()], r, 60, 8), c, 0, 0, depth); };
        edge(GLASS.w / 2, 8, PALE, 4); edge(GLASS.w / 2 + 14, 10, STONE, 0); t(cushion(7, GLASS.spring - GLASS.foot + 40, 12, 3), PALE, 0, (GLASS.spring + 40 + GLASS.foot) / 2, 4);
        for (const q of [-1, 1]) t(tube([[q * GLASS.w / 2, GLASS.spring - 30, 0], [q * 78, GLASS.spring + 14, 0], [q * 44, GLASS.spring + 52, 0], [q * 10, GLASS.spring + 14, 0], [0, GLASS.spring - 30, 0]], 4, 20, 6), PALE, 0, 0, 4);
        t(new THREE.TorusGeometry(30, 4, 8, 28), PALE, 0, GLASS.spring + 82, 4); t(cushion(GLASS.w + 50, 16, 34, 5), PALE, 0, GLASS.foot - 10, 8); for (const y of [220, 310, 400]) t(cushion(GLASS.w, 2.6, 4, 1), IRON, 0, y, 4);
    }
    const rose = new THREE.Mesh(new THREE.CircleGeometry(118, 48), new THREE.MeshBasicMaterial({ map: roseGlass(), fog: false })); rose.position.set(0, F + 575, -NAVE.z + 4); group.add(rose);
    const t = inside(stone, 0, 575, -NAVE.z + 6); t(new THREE.TorusGeometry(122, 11, 10, 60), PALE); t(new THREE.TorusGeometry(138, 9, 8, 60), STONE); t(new THREE.TorusGeometry(28, 5, 8, 30), PALE); for (let i = 0; i < 8; i++) t(cushion(6, 92, 9, 2.4), PALE, Math.sin(i / 8 * TAU) * 73, Math.cos(i / 8 * TAU) * 73, 0, { rz: -i / 8 * TAU });
    for (let i = 0; i < 8; i++) t(new THREE.TorusGeometry(20, 3.4, 6, 20), PALE, Math.sin((i + 0.5) / 8 * TAU) * 94, Math.cos((i + 0.5) / 8 * TAU) * 94, 0);
    // The opening for the sound of the bell: the village far below (its two shutters move: belfryModels.js), and the day that falls in by it
    const { at: [ox, oy, oz], w, h } = LOFT.shutters, view = canvasTexture(420, 580, (ctx, W, Q) => {
        const r = stream(31), g = ctx.createLinearGradient(0, 0, 0, Q); g.addColorStop(0, '#5d9fd8'); g.addColorStop(0.55, '#cfe6f2'); g.addColorStop(0.56, '#9dbb74'); g.addColorStop(1, '#6d9a48'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Q);
        for (let i = 0; i < 9; i++) { ctx.fillStyle = `rgba(255,255,255,${r(0.3, 0.7)})`; ctx.beginPath(); ctx.ellipse(r(0, W), r(40, 240), r(26, 70), r(8, 18), 0, 0, TAU); ctx.fill(); } for (let i = 0; i < 12; i++) { ctx.fillStyle = `hsl(${r(48, 96)}, 42%, ${r(42, 62)}%)`; const y = 330 + i * 21; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + r(-14, 14)); ctx.lineTo(W, y + 24); ctx.lineTo(0, y + 24); ctx.fill(); }
        ctx.strokeStyle = '#e8dcb8'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(180, Q); ctx.bezierCurveTo(230, 500, 120, 430, 250, 330); ctx.stroke();
        for (let i = 0; i < 26; i++) { const y = r(345, Q - 20), k = 0.5 + (y - 330) / 260, x = r(0, W); ctx.fillStyle = ['#f2ead8', '#e8d2a8', '#d8e0e2'][i % 3]; ctx.fillRect(x, y, 30 * k, 16 * k); ctx.fillStyle = ['#b5493a', '#8c4030', '#6a5a50'][i % 3]; ctx.beginPath(); ctx.moveTo(x - 4 * k, y); ctx.lineTo(x + 15 * k, y - 14 * k); ctx.lineTo(x + 34 * k, y); ctx.fill(); ctx.fillStyle = '#4d7a38'; ctx.beginPath(); ctx.arc(x + 44 * k, y + 8 * k, 10 * k, 0, TAU); ctx.fill(); }
    });
    group.add(sheet(w, h, new THREE.MeshBasicMaterial({ map: view, fog: false }), ox - 3, oy, oz, { rx: 0, ry: -Math.PI / 2 }));
    const q = inside(stone, ox - 4, oy, oz, { ry: -Math.PI / 2 }); for (const s of [-1, 1]) q(cushion(20, h + 34, 26, 5), PALE, s * (w / 2 + 8), 0, 6); q(cushion(w + 56, 20, 26, 5), PALE, 0, h / 2 + 10, 6); q(cushion(w + 56, 16, 46, 5), PALE, 0, -h / 2 - 8, 14); q(tube([[-w / 2 - 14, h / 2 + 20, 0], [-60, h / 2 + 66, 0], [0, h / 2 + 96, 0], [60, h / 2 + 66, 0], [w / 2 + 14, h / 2 + 20, 0]], 8, 24, 8), STONE, 0, 0, 2);
    const day = [[], [], []], corner = (t2, y, k, u) => { const [x, z2, z] = falls(y, k); day[0].push(ox - 6 + x, F + Math.max(1.6, z2), oz + t2 + z); day[2].push(u); day[1].push(0.5, 0.5); }, lo = oy - h / 2, hi = oy + h / 2, sq = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    for (const [a, b] of sq) corner(-w / 2 + w * a, lo + (hi - lo) * b, 1, 3.4); const n0 = day[2].length; for (const t2 of [-80, -27, 27, 80]) for (let k = 0; k < 5; k++) for (const [a, b] of sq) corner(t2, lo + (hi - lo) * a, (k + b) / 5, 0.55 * (1 - (k + b) / 5));
    const white = canvasTexture(4, 4, ctx => { ctx.fillStyle = '#ffe2ae'; ctx.fillRect(0, 0, 4, 4); }), noon = painted(day[0], day[1], day[2], [[0, n0], [n0, day[2].length]], light(white, 0.1)); noon.mesh.renderOrder = 2; noon.mesh.visible = false; group.add(noon.mesh);
    group.userData.noon = k => { noon.mesh.visible = k > 0; noon.set(0, k); noon.set(1, quality().shadows > 0 ? k : 0); };
}

/** The vault: blue webs with gold stars between ribs that make a star of every bay. */
function vaulting(group, stone, gold) {
    const pos = [], uv = [], N = 16, M = 5, len = [0]; for (let i = 1; i <= N; i++) { const u = k => Math.sin(k / N * Math.PI / 2), a = u(i - 1), b = u(i); len.push(len[i - 1] + Math.hypot((b - a) * 360, (arch(b) - arch(a)) * RISE)); }
    const quad = (a, b, c, d) => { for (const [p, q] of [a, b, c, a, c, d]) { pos.push(...p); uv.push(...q); } };
    for (const bay of NAVE.bays) for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const across of [true, false]) {
        const at = (i, j) => { const u = Math.sin(i / N * Math.PI / 2), w = u + (1 - u) * j / M, x = sx * NAVE.x * (across ? u : w), z = bay + sz * NAVE.half * (across ? w : u); return [[x, F + vault(u), z], [len[i] / 150, (across ? z : x) / 150]]; };
        for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    const web = surface(heaven(), 0.95); web.side = THREE.DoubleSide; web.emissive.set(0x1a2036); const mesh = new THREE.Mesh(geo, web); mesh.receiveShadow = true; group.add(mesh);
    const rib = (at, r, c) => stone.push(put(tube(Array.from({ length: 9 }, (_, i) => at(Math.sin(i / 8 * Math.PI / 2))), r, 16, 7), c, 0, 0, 0));
    for (const bay of NAVE.bays) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            const P = (u, w, y) => [sx * NAVE.x * u, vault(y) - 2, bay + sz * NAVE.half * w];
            rib(u => P(u, u, u), 9, PALE); rib(u => P(u, 1 - 0.55 * (1 - u), u), 5.5, STONE); rib(u => P(1 - 0.55 * (1 - u), u, u), 5.5, STONE);
        }
        for (const s of [-1, 1]) for (const q of [-1, 1]) rib(u => [s * (NAVE.x - 5), vault(u) - 2, bay + q * NAVE.half * u], 8, STONE);
        stone.push(put(cushion(2 * NAVE.x, 9, 11, 3), STONE, 0, H - 4, bay), put(cushion(11, 9, 2 * NAVE.half, 3), STONE, 0, H - 4, bay));
        gold.push(put(cyl(34, 26, 16, 24), GOLD, 0, H - 12, bay), put(new THREE.TorusGeometry(30, 5, 8, 28), RED, 0, H - 18, bay, front)); for (let i = 0; i < 8; i++) gold.push(put(ball(8, 10), GOLD, Math.sin(i / 8 * TAU) * 18, H - 21, bay + Math.cos(i / 8 * TAU) * 18, { sy: 0.6 }));
        for (const [x, z] of [[0, 110], [0, -110], [286, 0], [-286, 0]]) gold.push(put(cyl(13, 10, 10, 16), GOLD, x, H - 9, bay + z));
    }
    for (const z of [-592, -200, 200, 592]) for (const s of [-1, 1]) rib(u => [s * NAVE.x * u, vault(u) - 3, z], 14, PALE);
    // Clustered piers with capitals, down to the floor
    for (const z of [-592, -200, 200, 592]) for (const s of [-1, 1]) {
        for (const [dx, dz, r] of [[0, 0, 19], [-6, 22, 9], [-6, -22, 9], [-16, 11, 7], [-16, -11, 7]]) stone.push(put(cyl(r, r, NAVE.spring + 24, 14), dx ? STONE : PALE, s * (514 + dx), (NAVE.spring + 24) / 2, z + dz));
        stone.push(put(cushion(64, 20, 76, 6), PALE, s * 506, NAVE.spring + 20, z), put(cushion(54, 9, 66, 4), STONE, s * 508, NAVE.spring + 2, z), put(cushion(72, 34, 84, 7), STONE, s * 506, 17, z), put(cushion(62, 14, 74, 5), PALE, s * 508, 40, z));
        for (let i = -2; i <= 2; i++) gold.push(put(ball(8, 10), GOLD, s * 480, NAVE.spring + 10, z + i * 14, { sy: 1.5 }));
    }
}

function clock(group, stone, wood, metal, gold) {
    const { at: [cx, cy, cz], r: R, door } = LOFT.clock, I = 'XII I II III IIII V VI VII VIII IX X XI'.split(' ');
    const dial = canvasTexture(768, 768, (ctx, w) => {
        const C = w / 2, r = stream(12); ctx.fillStyle = '#c99a3c'; ctx.fillRect(0, 0, w, w); ctx.translate(C, C); const disc = (q, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, q, 0, TAU); ctx.fill(); };
        disc(380, '#e4b84e'); disc(366, '#1d3570'); disc(262, '#e4b84e'); disc(254, '#f1e6c8'); disc(150, '#e4b84e'); disc(144, '#274a94');
        ctx.fillStyle = '#f2c95c'; ctx.font = '700 58px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; I.forEach((n, i) => { ctx.save(); ctx.rotate(i / 12 * TAU); ctx.translate(0, -314); ctx.fillText(n, 0, 0); ctx.restore(); });
        for (let i = 0; i < 60; i++) { ctx.save(); ctx.rotate(i / 60 * TAU); ctx.fillStyle = i % 5 ? '#6a4a2a' : '#a8342c'; ctx.fillRect(i % 5 ? -2 : -5, -250, i % 5 ? 4 : 10, i % 5 ? 14 : 26); ctx.restore(); }
        for (let i = 0; i < 16; i++) { ctx.save(); ctx.rotate(i / 16 * TAU); ctx.fillStyle = i % 2 ? '#f2c95c' : '#e08a2c'; ctx.beginPath(); ctx.moveTo(-15, -60); ctx.quadraticCurveTo(i % 2 ? 0 : 16, -95, 0, -134); ctx.lineTo(15, -60); ctx.fill(); ctx.restore(); } disc(66, '#f6d468');
        ctx.fillStyle = '#7a4a1c'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 22, -10, 6, 0, TAU); ctx.fill(); } ctx.strokeStyle = '#7a4a1c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 6, 28, 0.35, Math.PI - 0.35); ctx.stroke(); // a sun with a face, as on any old tower clock
        ctx.fillStyle = '#8a6a3a'; ctx.font = 'italic 600 26px Georgia, serif'; ctx.fillText('ANNO', -200, 0); ctx.fillText('1426', 200, 0);
        for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(60,50,30,${r(0.04, 0.16)})`; ctx.beginPath(); ctx.arc(r(-380, 380), r(-380, 380), r(1, 7), 0, TAU); ctx.fill(); }
    });
    const face = new THREE.Mesh(new THREE.CircleGeometry(R, 64), surface(dial, 0.6)); face.material.emissive.set(0x2a2418); face.position.set(cx, F + cy, cz - 1); face.rotation.y = Math.PI; group.add(face);
    // The case: a small cathedral in oak, with a gable over the dial and her two doors in it. +z of `t` is into the room
    let t = inside(wood, cx, cy, cz, { ry: Math.PI }), g = inside(gold, cx, cy, cz, { ry: Math.PI });
    for (const s of [-1, 1]) { t(cushion(40, 350, 56, 6), OAK, s * 171, 0, -30); t(cushion(20, 366, 14, 4), DARK, s * 176, 0, 2); t(profile([[-20, 0], [20, 0], [0, 92]], 40, 2), DARK, s * 171, 174, -22); g(ball(8, 14), GOLD, s * 171, 272, -22); for (const y of [-120, -40, 40, 120]) g(ball(7, 10), GOLD, s * 176, y, 9); }
    t(cushion(380, 34, 60, 6), OAK, 0, -160, -28); t(cushion(400, 16, 70, 5), DARK, 0, -178, -24); t(cushion(380, 26, 58, 6), OAK, 0, 164, -28); t(cushion(310, 310, 30, 5), DARK, 0, 0, -44);
    for (const [q, z, c] of [[R + 5, 0, GOLD], [R + 15, -4, OAK]]) (c === GOLD ? g : t)(new THREE.TorusGeometry(q, 7, 10, 70), c, 0, 0, z);
    const dy = door[1] - cy; t(cushion(170, 14, 62, 4), DARK, 0, dy - 86, -26); for (const s of [-1, 1]) t(cushion(28, 160, 56, 5), OAK, s * 71, dy - 2, -30); t(cushion(170, 26, 56, 5), OAK, 0, dy + 72, -30); t(cushion(120, 150, 6, 2), 0x140d08, 0, dy, -54);
    for (const s of [-1, 1]) { t(cushion(120, 13, 66, 4), DARK, s * 48, dy + 112, -24, { rz: -s * 0.72 }); for (let i = 0; i < 4; i++) g(ball(6.5, 10), GOLD, s * (16 + i * 21), dy + 150 - i * 19, 6); } t(profile([[-84, 0], [84, 0], [0, 74]], 40, 1), OAK, 0, dy + 78, -28); g(new THREE.TorusGeometry(15, 4, 8, 24), GOLD, 0, dy + 106, -4); g(ball(9, 14), GOLD, 0, dy + 160, -14);
    // Lead weights on their ropes, and brackets that carry it all
    for (const [x, l] of [[-150, 60], [150, 110]]) { metal.push(put(cyl(1.6, 1.6, 150 + l, 6), 0xa08860, x, 235 - (150 + l) / 2, 556), put(cyl(15, 15, 58, 18), 0x5a5f68, x, 85 - l + 40, 556)); }
    for (const s of [-1, 1]) stone.push(put(profile([[0, 0], [52, 0], [0, -70]], 34, 3), PALE, s * 120, 232, NAVE.z, { ry: Math.PI / 2 }));
    // The movement: an iron frame on the floor, its drum and small wheels; three arbors stand empty (the gears for them move: belfryModels.js)
    t = inside(metal, 0, 0, 505); for (const x of [-162, 162]) for (const z of [-32, 32]) { t(cyl(8, 8, 176, 14), IRON, x, 88, z); t(ball(11, 14), BRASS, x, 182, z); t(cyl(13, 16, 10, 14), IRON, x, 5, z); }
    for (const y of [34, 168]) { for (const z of [-32, 32]) t(cushion(330, 13, 9, 3), IRON, 0, y, z); for (const x of [-162, 162]) t(cushion(9, 13, 70, 3), IRON, x, y, 0); }
    for (const [x, q] of [[-78, 34], [78, 34]]) { t(cyl(q, q, 46, 28), 0x8a6a42, x, 100, 4, front); for (let i = 0; i < 6; i++) t(new THREE.TorusGeometry(q + 1.5, 2.4, 6, 28), 0xc0a878, x, 100, -14 + i * 7); for (const z of [-22, 30]) t(cyl(q + 12, q + 12, 4, 30), BRASS, x, 100, z, front); }
    for (const [x, y] of LOFT.arbors) { t(cyl(5, 5, 74, 12), TIN, x, y, -30, front); t(ball(8, 14), RED, x, y, -68); if (y > 190) { for (const s of [-1, 1]) t(tube([[s * 60, 172, -32], [s * 30, 196, -32], [0, 206, -32]], 5, 12, 8), IRON); } } t(cyl(4, 4, 130, 10), TIN, 0, 236, 26); t(tube([[0, 296, 26], [0, 310, 34], [0, 330, 40]], 4, 8, 8), TIN);
}

function things(group, stone, wood, matt, metal) {
    // The bell's oak yoke across the bay, iron straps, the rope down to the floor (the bell swings: belfryModels.js)
    const [, , bz] = LOFT.bell.at; let t = inside(wood, 0, 0, bz); t(cushion(200, 38, 42, 6), OAK, 0, 724, 0); for (const s of [-1, 1]) { t(cushion(22, 90, 30, 4), DARK, s * 84, 774, 0); inside(metal, 0, 0, bz)(cushion(16, 46, 48, 3), IRON, s * 46, 724, 0); } metal.push(put(new THREE.TorusGeometry(46, 5, 8, 36), IRON, 86, 724, bz, { ry: Math.PI / 2 }), put(tube([[86, 680, bz + 42], [90, 400, bz + 44], [84, 120, bz + 48], [92, 30, bz + 52]], 3, 24, 6), 0xc0a878, 0, 0, 0), put(cyl(6, 6, 70, 12), RED, 90, 160, bz + 47));
    // A small organ nobody plays: case, pipes in a wave, keys, a stool
    t = inside(wood, -360, 0, -556); t(cushion(230, 200, 82, 6), OAK, 0, 100, 0); t(cushion(240, 14, 92, 4), DARK, 0, 206, 0); for (const s of [-1, 1]) t(cushion(22, 128, 80, 5), OAK, s * 104, 270, -4); t(cushion(236, 18, 86, 5), DARK, 0, 322, 0); for (const x of [-66, 0, 66]) { t(cushion(56, 80, 5, 2), 0x9a6c42, x, 64, 41); t(new THREE.TorusGeometry(16, 3, 8, 20), 0xb98a4e, x, 64, 44); } t(cushion(170, 9, 34, 3), DARK, 0, 142, 50);
    for (let i = 0; i < 26; i++) t(cushion(5.4, 5, 28, 1), WAX, -72 + i * 5.8, 149, 52); for (let i = 0; i < 25; i++) if (i % 7 !== 2 && i % 7 !== 6) t(cushion(3.2, 5, 16, 1), 0x1c1614, -69 + i * 5.8, 153, 46); t = inside(metal, -360, 0, -556);
    for (let i = 0; i < 13; i++) { const x = (i - 6) * 14.4, h = 92 + 26 * Math.cos(i * 0.52), base = 216; t(cyl(6.2, 6.2, h, 14), TIN, x, base + 14 + h / 2, 26); t(new THREE.ConeGeometry(6.2, 14, 14), TIN, x, base + 7, 26, { rx: Math.PI }); t(cushion(6, 7, 3, 1), 0x3a3d44, x, base + 26, 31.4); } for (let i = 0; i < 11; i++) { const h = 62 + 32 * Math.sin((i + 0.5) / 11 * Math.PI); t(cyl(7.6, 7.6, h, 14), TIN, (i - 5) * 17, 330 + h / 2, -20); t(cushion(7, 8, 3, 1), 0x3a3d44, (i - 5) * 17, 344, -13); }
    // The jackdaws' nest on the vestry wardrobe, and another behind the pipes, with what they have taken a fancy to
    t = inside(wood, 355, 0, -270); t(cushion(126, 178, 84, 5), 0x6d4528, 0, 95, 0); t(cushion(142, 12, 98, 4), DARK, 0, 184, 0); t(cushion(138, 14, 94, 4), DARK, 0, 7, 0); for (const z of [-21, 21]) for (const y of [56, 134]) t(cushion(5, 64, 34, 2), 0x8a5c36, -63, y, z); for (const z of [-5, 5]) inside(metal, 355, 0, -270)(ball(4, 10), BRASS, -67, 98, z);
    for (const [x, y, z, n] of [[355, 190, -270, 70], [-360, 426, -566, 46]]) { for (let i = 0; i < n; i++) { const a = i * 2.4, q = 26 + (i % 4) * 5; matt.push(put(cyl(1.5, 1.5, 44, 5), [0x8a6a42, 0xa88552, 0x6d5134][i % 3], x + Math.cos(a) * q, y + 3 + (i % 5) * 4, z + Math.sin(a) * q * 0.8, { rz: Math.PI / 2, ry: a + 1.3 + (i % 3) * 0.2, order: 'YXZ' })); } for (let i = 0; i < 6; i++) metal.push(put(cyl(4, 4, 1.4, 14), [GOLD, 0xd8dde2, RED][i % 3], x + Math.cos(i * 2) * 17, y + 6, z + Math.sin(i * 2) * 14, { rx: 0.4 * i })); }
    // The angel in lime wood who has lost some of his paint (his halo is a gear: belfryModels.js)
    t = inside(matt, 420, 0, 120, { ry: -Math.PI / 2 - 0.2 }); inside(stone, 420, 0, 120)(cushion(74, 70, 74, 6), PALE, 0, 35, 0); t(lathe([[0, 0], [25, 0], [23, 30], [17, 80], [15, 110], [19, 134], [10, 146], [0, 148]], 26), 0xe6d8b8, 0, 70, 0); t(lathe([[25.4, 2], [24.4, 12], [23.6, 12], [24.6, 0]], 26), GOLD, 0, 70, 0); for (let i = 0; i < 7; i++) t(tube([[Math.sin(i * 0.9) * 14, 180, Math.cos(i * 0.9) * 14], [Math.sin(i * 0.9 + 0.1) * 18, 130, Math.cos(i * 0.9 + 0.1) * 18], [Math.sin(i * 0.9) * 23.6, 76, Math.cos(i * 0.9) * 23.6]], 2.2, 10, 5), 0xd2c29c); t(ball(15, 22), 0xf0d2b0, 0, 232, 2, { sy: 1.12 }); t(ball(16.4, 20), 0xc89a4a, 0, 236, -3); for (let i = 0; i < 9; i++) t(ball(6, 10), 0xc89a4a, Math.sin(i * 0.7 - 2.8) * 15, 226 + (i % 3) * 5, Math.cos(i * 0.7 - 2.8) * 13 - 4);
    for (const s of [-1, 1]) { t(ball(1.7, 8), 0x2a2018, s * 5, 233, 16.4); t(tube([[s * 17, 206, 0], [s * 22, 182, 12], [s * 4, 188, 24]], 5.6, 12, 9), 0xe6d8b8); t(ball(5, 10), 0xf0d2b0, s * 3, 190, 26); for (let i = 0; i < 7; i++) t(cushion(13, 74 - i * 6, 4, 2), i % 2 ? 0xf6efdc : GOLD, s * (14 + i * 6), 196 - i * 2 + 10, -18 - i * 0.8, { rz: s * (0.2 + i * 0.12) }); }
    // Pews one on another, crates, the sacristan's chest, the cracked old bell, rolled banners, books
    for (const [y, ry] of [[0, 0], [56, 0.05]]) { t = inside(wood, -390, y, 250, { ry }); for (const z of [-44, 40]) { t(cushion(132, 7, 32, 2.4), OAK, 0, 28, z); t(cushion(132, 26, 5, 2), OAK, 0, 40, z - 17); for (const s of [-1, 1]) t(cushion(7, 54, 38, 3), DARK, s * 63, 27, z); } }
    for (const [x, y, z, w, h, d, ry] of [[345, 0, -515, 128, 100, 108, 0], [350, 100, -530, 72, 60, 64, 0]]) { t = inside(wood, x, y, z, { ry }); t(cushion(w - 8, h - 6, d - 8, 2), 0x8a6844, 0, h / 2, 0); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { t(cushion(w, h / 4 - 3, 5, 1.6), k % 2 ? 0xa9824f : 0x9a7546, 0, h * (k + 0.5) / 4, s * (d / 2 - 2)); t(cushion(5, h / 4 - 3, d, 1.6), k % 2 ? 0xa9824f : 0x9a7546, s * (w / 2 - 2), h * (k + 0.5) / 4, 0); } t(cushion(w, 5, d, 2), 0xa9824f, 0, h - 2, 0); }
    t = inside(wood, -450, 0, -110); t(cushion(88, 72, 146, 4), 0x6d4528, 0, 36, 0); t(cushion(94, 11, 152, 4), DARK, 0, 76, 0); for (const z of [-54, 0, 54]) inside(metal, -450, 0, -110)(cushion(94, 78, 9, 2), IRON, 0, 39, z); inside(metal, -450, 0, -110)(cushion(5, 24, 20, 2), BRASS, 46, 58, 24);
    t = inside(metal, 300, 0, 370); t(lathe([[0, 104], [16, 103], [30, 92], [36, 62], [46, 26], [60, 6], [62, 0], [54, 0], [40, 24]], 36), 0x7f8a62); for (const [q, y] of [[37, 60], [48, 24], [31, 90]]) t(new THREE.TorusGeometry(q, 2, 6, 36), 0xa6a070, 0, y, 0, front); inside(matt, 300, 0, 370)(tube([[-46, 27, -12], [-39, 44, -11], [-37, 58, -4], [-33, 78, -9]], 1.4, 14, 5), 0x201c16); // (its crack)
    for (let i = 0; i < 6; i++) { const x = -478 + (i % 3) * 22, y = 13 + Math.floor(i / 3) * 24, z = 480, c = [RED, BLUE, 0x2f7a52, GOLD, 0x6a3a86, WAX][i]; matt.push(put(cyl(12, 12, 150 - i * 6, 16), c, x + (i > 2 ? 10 : 0), y, z, front), put(new THREE.TorusGeometry(12.4, 1.8, 6, 18), GOLD, x + (i > 2 ? 10 : 0), y, z + 40), put(new THREE.TorusGeometry(12.4, 1.8, 6, 18), GOLD, x + (i > 2 ? 10 : 0), y, z - 40)); wood.push(put(cyl(3, 3, 168, 8), DARK, x + (i > 2 ? 10 : 0), y, z, front)); }
    const r = stream(17); for (let i = 0; i < 11; i++) matt.push(put(cushion(34 + (i % 3) * 5, 8, 26, 1.6), [RED, BLUE, 0x5a4630, 0x2f7a52, OAK][i % 5], [-230, 210][i % 2] + r(-3, 3), 4.5 + Math.floor(i / 2) * 8.2, [-560, 560][i % 2] + r(-3, 3), { ry: r(-0.4, 0.4) }));
    for (let i = 0; i < 60; i++) { const a = r(0, TAU), q = r(40, 420); matt.push(put(cushion(11, 0.8, 3.4, 0.3), i % 3 ? 0xe8e8ec : 0x8f98a8, Math.cos(a) * q, 1, Math.sin(a) * q * 1.2, { ry: r(0, 6) })); } // feathers, as pigeons leave them
    for (const [x, y, z, s] of [[-508, 390, -560, 1], [508, 392, 560, -1], [508, 392, -230, -1]]) for (let i = 0; i < 6; i++) { const a = i / 5 * Math.PI / 2; matt.push(put(tube([[x, y, z], [x + s * Math.cos(a) * 34, y - 34 * Math.abs(Math.sin(a)) + 8, z + (z > 0 ? -1 : 1) * Math.sin(a) * 34]], 0.5, 3, 4), 0xe4e0d4, 0, 0, 0)); if (i < 5) for (const q of [14, 25]) matt.push(put(tube([0, 1].map(k => { const b = (i + k) / 5 * Math.PI / 2; return [x + s * Math.cos(b) * q, y - q * Math.sin(b) + 5, z + (z > 0 ? -1 : 1) * Math.sin(b) * q]; }), 0.4, 2, 4), 0xe4e0d4, 0, 0, 0)); }
}

export const buildBelfry = arena => {
    const group = new THREE.Group(), stone = [], gold = [], wood = [], matt = [], metal = [], { x: X, z: Z } = NAVE;
    group.name = 'toybox:belfry';
    const boards = planks(); boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(1, 1.15); group.add(sheet(2 * X, 2 * Z, surface(boards, 0.86), 0, 0, 0));
    const wall = blocks(), wm = surface(wall, 0.96); group.add(sheet(2 * X, H, wm, 0, H / 2, Z, { rx: 0, ry: Math.PI }), sheet(2 * X, H, wm, 0, H / 2, -Z, { rx: 0 }), sheet(2 * Z, H, wm, X, H / 2, 0, { rx: 0, ry: -Math.PI / 2 }), sheet(2 * Z, H, wm, -X, H / 2, 0, { rx: 0, ry: Math.PI / 2 }));
    vaulting(group, stone, gold); windows(group, stone); clock(group, stone, wood, metal, gold); things(group, stone, wood, matt, metal);
    for (const [parts, look, casts] of [[stone, { roughness: 0.94 }, false], [gold, { roughness: 0.32, metalness: 0.25 }, false], [wood, { roughness: 0.7 }, true], [matt, { roughness: 0.92, side: THREE.DoubleSide }, true], [metal, { roughness: 0.34, metalness: 0.3 }, true]]) { // (the sun comes in through what is built of stone: that casts no shadow)
        const mesh = new THREE.Mesh(groundShade(bake(parts), 60, 0.7), kitMaterial({ flatShading: false, metalness: 0, ...look }));
        mesh.castShadow = casts; mesh.receiveShadow = true; group.add(mesh);
    }
    group.add(contactShadows(arena.solids.filter(s => !s.id.startsWith('vault'))), glows([
        ...WINDOWS.map(({ x, z, sun }, i) => ({ at: [x * (sun ? 0.97 : 0.66), sun ? 380 : 2.4, z], w: sun ? 420 : 330, h: sun ? 700 : 380, color: PALETTES[i][sun ? 1 : 0], k: sun ? 0.16 : 0.42, ...(sun ? { ry: -Math.PI / 2 } : { rx: -Math.PI / 2 }) })),
        { at: [0, 3, -480], w: 420, h: 260, color: 0xc060a0, k: 0.3, rx: -Math.PI / 2 }, { at: [0, 420, NAVE.z - 62], w: 620, h: 620, color: 0xffd890, k: 0.1, ry: Math.PI },
    ]));
    return { group, blades: null };
};
