/**
 * The orchard round the chestnut fort: everything that is not part of the game on the road. Seen by chestnut men of a hand's height, so a tree is a
 * tower, and a leaf is a blanket.
 *
 *   buildLand(group)     the sky with its hills, the ground, the apple trees, grass and fallen leaves
 *   offRoad(x, z)        how far a place is from the middle of the road · clear(x, z, r): nothing of the fort or the road within r
 *   TREE_SPOTS           [{ x, z, s }] the big trunks just outside the fence
 *   sway                 the uniform that moves the grass; advance sway.value
 *
 *   sky       one painted ring that stays round the camera: the last warm light, clouds, four rows of hills with fields, hedges, a farm, standing stones
 *   ground    one mesh; a mask says where it is trodden earth, where leaves lie deep and where it is dark, and three small tiles are mixed by it
 *   trees     trunks with bark, moss, roots and boughs; their leaves are cards out of one sheet
 * What lies about in the orchard is in hillfortOrchard.js. Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { mix, noise, speckle, stream } from '../../world/roomKit.js';
import { evenLit, swaying } from './fieldModels.js';
import { BOARD, FORGE, FORT, HORN_PLATE, LAND, NODES, PADS, ROAD_EDGES, ROAD_HALF, TREES, outside } from './hillfortMap.js';
import { raw, tex } from './lookKit.js';

const F = groundLevel, TAU = Math.PI * 2, MORE = LAND.x - 1400, HALF = 2600 + MORE; // HALF: how far the mask of the ground reaches
export const AUTUMN = [0xd8872a, 0xc8642a, 0xe0ac3a, 0xa9482a, 0xb89a3c, 0x9a8f3a];
export const sway = { value: 0 };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, many = () => Math.max(0.35, quality().trees);

const AREA = Math.min(2.6, (LAND.x / 1400) ** 2);
const CELL = 60, grid = new Map(), key = (i, j) => i * 1000 + j;
for (const e of ROAD_EDGES) for (const [x, z] of e.pts) { const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z]); }
/** How far a place is from the middle of the road; 120 and more is all the same. */
export function offRoad(x, z) { let d = 120; const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [px, pz] of grid.get(key(a + i, b + j)) ?? []) d = Math.min(d, Math.hypot(px - x, pz - z)); return d < 120 ? Math.max(0, d - (ROAD_HALF - 38)) : d; }
export const clear = (x, z, r) => offRoad(x, z) > r && PADS.every(p => Math.hypot(p.x - x, p.z - z) > 46) && Math.hypot(x, z) > FORT.r + 16 && [FORGE, HORN_PLATE, BOARD].every(p => Math.hypot(p.x - x, p.z - z) > 42) && TREES.every(o => Math.hypot(o.tree.x - x, o.tree.z - z) > 30 && Math.hypot(o.x - x, o.z - z) > 24);
export const TREE_SPOTS = Object.freeze([[-1960, 1150, 1.2], [-2040, -420, 1.05], [-1900, -1500, 0.9], [2010, 900, 1.15], [2060, -760, 1.3], [1880, -1750, 0.95], [-760, 1990, 1.1], [820, 2030, 1.2], [1650, 1900, 0.9], [-1050, -2010, 1.05], [620, -1980, 1.2], [-1750, 2080, 1]].map(([x, z, s]) => { const [a, b] = outside(x, z); return Object.freeze({ x: a, z: b, s }); }));

// --- The sky and the hills -------------------------------------------------------------------------------------------------------------------
const LOW = -9, TOP = 46; // degrees of height the picture reaches
function sky(group) {
    const map = tex(4096, 1024, (c, w, h) => {
        const r = stream(77), Y = deg => h * (1 - (deg - LOW) / (TOP - LOW)), g = c.createLinearGradient(0, 0, 0, Y(-1)); for (const [s, v] of [[0, '#8db0c4'], [0.35, '#b4c6c4'], [0.66, '#e2d8b8'], [0.88, '#f6dca2'], [1, '#f4cf90']]) g.addColorStop(s, v); c.fillStyle = g; c.fillRect(0, 0, w, h);
        const soft = (x, y, a, b, color) => { for (const o of [-w, 0, w]) { c.save(); c.translate(x + o, y); c.scale(a, b); const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, color); q.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.fillStyle = q; c.fillRect(-1, -1, 2, 2); c.restore(); } };
        const sun = (Math.atan2(-0.55, -0.5) / TAU + 1) % 1 * w; soft(sun, Y(18), 900, 420, 'rgba(255,236,178,0.75)'); soft(sun, Y(30), 300, 210, 'rgba(255,250,222,0.8)');
        // Clouds: a flat grey belly, and heads the sun lies on
        for (let i = 0; i < 30; i++) { const x = r(0, w), up = r(5, 40), y = Y(up), q = r(60, 190) * (0.5 + up / 40), n = 9 + Math.floor(q / 14); for (let k = 0; k < n; k++) { const t = k / (n - 1) * 2 - 1, a = q * r(0.16, 0.34), dy = -(1 - t * t) * q * 0.26; soft(x + t * q, y + dy * r(0.2, 1), a * 1.5, a * 0.72, 'rgba(255,246,226,0.34)'); soft(x + t * q, y + a * 0.35, a * 1.5, a * 0.42, 'rgba(176,166,160,0.2)'); } for (let k = 0; k < 7; k++) soft(x + r(-0.7, 0.7) * q, y - q * r(0.1, 0.3), q * 0.2, q * 0.1, 'rgba(255,255,248,0.5)'); }
        for (let i = 0; i < 26; i++) soft(r(0, w), Y(r(14, 44)), r(200, 520), r(4, 10), 'rgba(255,248,232,0.3)');
        // Hills: whole waves only, so that the ring closes
        const waves = (seed, amp) => { const q = stream(seed), list = [3, 5, 8, 13, 21].map(n => [n, q(0, TAU), q(0.5, 1) / n ** 0.8]); return x => list.reduce((s, [n, p, a]) => s + Math.sin(x / w * TAU * n + p) * a, 0) * amp; };
        const rows = [[9, 2.8, '#b3b9ae', '#c9c6ae', 11], [6.6, 2.1, '#a3a07a', '#bdb083', 12], [4.4, 1.6, '#9a8f52', '#ab9a5c', 13], [2, 1.1, '#857e3e', '#98883f', 14]];
        rows.forEach(([base, amp, color, low, seed], n) => {
            const f = waves(seed, amp), top = x => Y(base + f(x)), q = stream(seed + 50), b = c.createLinearGradient(0, Y(base + amp * 1.5), 0, Y(base - 4)); b.addColorStop(0, color); b.addColorStop(1, low); c.save(); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, top(x)); c.lineTo(w, h); c.closePath(); c.fillStyle = b; c.fill(); c.clip();
            if (n) { // fields between hedges, and woods that follow the slope
                for (let i = 0; i < 46 + n * 12; i++) { const x = q(0, w), wd = q(70, 220), y = top(x) + q(6, 30 + 30 * n), t = q(7, 15) * (0.7 + n * 0.35), s = q(-0.12, 0.12); c.fillStyle = ['rgba(214,182,96,0.55)', 'rgba(150,120,70,0.5)', 'rgba(132,142,66,0.55)', 'rgba(190,140,70,0.45)', 'rgba(226,206,140,0.5)'][i % 5]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + wd, y + wd * s); c.lineTo(x + wd * 1.15, y + wd * s + t); c.lineTo(x - wd * 0.12, y + t); c.closePath(); c.fill(); if (i % 2) { c.strokeStyle = 'rgba(90,70,40,0.22)'; c.lineWidth = 1; for (let k = 1; k < 5; k++) { c.beginPath(); c.moveTo(x, y + t * k / 5); c.lineTo(x + wd, y + wd * s + t * k / 5); c.stroke(); } } for (let k = 0; k < wd; k += 5) { const u = q(2, 4.5) * (0.5 + n * 0.25); c.fillStyle = ['#6c6a34', '#8a6a30', '#7a5a2c'][k % 3]; c.beginPath(); c.arc(x + k, y + k * s, u, 0, TAU); c.fill(); } }
                for (let i = 0; i < 16; i++) { const x = q(0, w), wd = q(60, 260); for (let k = 0; k < wd; k += 4) { const xx = (x + k) % w, u = q(4, 9) * (0.45 + n * 0.3) * (0.4 + Math.sin(k / wd * Math.PI)), y = top(xx) + q(-2, 9); c.fillStyle = ['#a8642c', '#b98a34', '#8a7a36', '#96502a', '#c0923c', '#6f7436'][Math.floor(q(0, 6))]; c.beginPath(); c.ellipse(xx, y, u, u * 1.2, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,230,160,0.28)'; c.beginPath(); c.ellipse(xx - u * 0.25, y - u * 0.4, u * 0.5, u * 0.4, 0, 0, TAU); c.fill(); } }
            }
            c.restore();
            const house = (x, k, roof) => { const y = top(x) + 3; c.fillStyle = '#efe2c4'; c.fillRect(x - 13 * k, y - 11 * k, 26 * k, 12 * k); c.fillStyle = roof; c.beginPath(); c.moveTo(x - 16 * k, y - 10 * k); c.lineTo(x - 9 * k, y - 22 * k); c.lineTo(x + 9 * k, y - 22 * k); c.lineTo(x + 16 * k, y - 10 * k); c.fill(); c.fillStyle = '#7a5a44'; c.fillRect(x + 3 * k, y - 27 * k, 4 * k, 7 * k); c.fillStyle = '#ffcf70'; for (const o of [-8, 0, 8]) c.fillRect(x + o * k - 1.6 * k, y - 7 * k, 3.2 * k, 4 * k); for (let i = 0; i < 9; i++) soft(x + 5 * k + i * i * 0.7 * k, y - 30 * k - i * 7 * k, (3 + i * 1.3) * k, (3 + i) * k, 'rgba(240,232,216,0.3)'); };
            if (n === 2) { for (const [x, k, v] of [[620, 1, '#9a4f38'], [664, 0.7, '#7c5a3a'], [2230, 1.1, '#a0553a'], [2290, 0.75, '#8a4a34'], [2180, 0.7, '#7c5a3a'], [3420, 0.9, '#8e4a36']]) house(x, k, v); for (let i = 0; i < 9; i++) { const x = 2360 + i * 15, y = top(x) + 4; c.fillStyle = i % 2 ? '#a88a3a' : '#8f7e36'; c.beginPath(); c.ellipse(x, y - 16, 3.6, 18, 0, 0, TAU); c.fill(); } }
            if (n === 1) { const at = 1420; for (let i = 0; i < 9; i++) { const x = at + (i - 4) * 11, y = top(x), t = 14 + (i * 7) % 6; c.fillStyle = i % 2 ? '#7f7c6c' : '#8f8b7a'; c.beginPath(); c.moveTo(x - 3, y + 3); c.lineTo(x - 2.4, y - t); c.lineTo(x + 2, y - t - 2); c.lineTo(x + 3, y + 3); c.fill(); if (i % 3 === 0) c.fillRect(x - 3, y - t - 4, 17, 4); } }
            soft(r(0, w), Y(base - 1.5), 900, 26, 'rgba(255,232,186,0.5)'); soft(r(0, w), Y(base - 1.2), 1100, 22, 'rgba(255,236,200,0.45)');
        });
    });
    const R = 1800, tan = d => Math.tan(d * Math.PI / 180) * R, g = new THREE.CylinderGeometry(R, R, tan(TOP) - tan(LOW), 72, 24, true), P = g.attributes.position, uv = g.attributes.uv, y0 = (tan(TOP) + tan(LOW)) / 2;
    for (let i = 0; i < P.count; i++) { P.setY(i, P.getY(i) + y0); uv.setY(i, (Math.atan2(P.getY(i), R) * 180 / Math.PI - LOW) / (TOP - LOW)); }
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -20; m.userData.noHit = true; m.onBeforeRender = (_, __, camera) => m.matrixWorld.setPosition(camera.position); group.add(m);
}

// --- The ground ------------------------------------------------------------------------------------------------------------------------------
/** A small square that goes on over its own edges. */
function tile(seed, paint, S = 512) { const t = tex(S, S, c => paint(c, stream(seed), S, (x, y, q, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -q && x + dx < S + q && y + dy > -q && y + dy < S + q) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); } }), [1, 1]); t.anisotropy = 16; return t; }
const blotch = (c, q, color) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(-q, -q, 2 * q, 2 * q); };
/** A leaf lying flat, drawn: kind 0 maple, 1 oak, 2 chestnut, 3 apple. */
export function leafShape(c, w, kind) {
    c.beginPath();
    if (kind === 0) for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = w * (0.3 + 0.13 * Math.abs(Math.cos(a * 2.5)) + 0.04 * Math.cos(a * 15)); c.lineTo(Math.sin(a) * q, -w * 0.03 - Math.cos(a) * q); }
    if (kind === 1) for (let i = 0; i <= 60; i++) { const k = i / 60, s = k < 0.5 ? 1 : -1, u = k < 0.5 ? k * 2 : 2 - k * 2; c.lineTo(s * w * 0.24 * Math.sin(u * Math.PI) ** 0.6 * (0.78 + 0.24 * Math.cos(u * 26)), w * (-0.44 + 0.84 * u)); }
    if (kind === 2) { for (let i = -2; i <= 2; i++) { c.save(); c.translate(0, w * 0.3); c.rotate(i * 0.62); c.moveTo(0, 0); c.ellipse(0, -w * 0.36, w * 0.1, w * (0.36 - 0.04 * Math.abs(i)), 0, Math.PI / 2, TAU + Math.PI / 2); c.restore(); } }
    if (kind === 3) c.ellipse(0, -w * 0.04, w * 0.24, w * 0.38, 0, 0, TAU);
    c.fill();
}
/** What the ground is at x, z, 0 … 1 each: trodden earth, deep leaves, shade. */
function soil(x, z) {
    const wob = (noise(x / 62 + 40, z / 62 + 40) - 0.5) * 0.55 + (noise(x / 17 + 90, z / 17 + 90) - 0.5) * 0.3, inside = Math.abs(x) < LAND.x && Math.abs(z) < LAND.z; let earth = 0, leaves = 0, dark = 0;
    if (inside) { earth = smooth(100, 40, offRoad(x, z) + wob * 60) * 0.85; for (const p of [...PADS, FORGE, HORN_PLATE, BOARD]) earth = Math.max(earth, smooth(96, 44, Math.hypot(p.x - x, p.z - z) + wob * 46)); earth = Math.max(earth, smooth(330, 190, Math.hypot(x, z) + wob * 110)); }
    for (const o of TREES) { const d = Math.hypot(o.tree.x - x, o.tree.z - z); leaves = Math.max(leaves, smooth(190, 60, d + wob * 90)); dark = Math.max(dark, 0.7 * smooth(80, 14, d)); }
    for (const t of TREE_SPOTS) { const d = Math.hypot(t.x - x, t.z - z) / t.s; if (d > 900) continue; leaves = Math.max(leaves, smooth(800, 260, d + wob * 330)); dark = Math.max(dark, 0.9 * smooth(300, 70, d), 0.34 * smooth(700, 300, d)); }
    const edge = Math.min(Math.abs(Math.abs(x) - LAND.x), Math.abs(Math.abs(z) - LAND.z)), along = Math.abs(x) < LAND.x + 60 && Math.abs(z) < LAND.z + 60; if (along) { leaves = Math.max(leaves, 0.9 * smooth(74, 12, edge + wob * 70)); dark = Math.max(dark, 0.4 * smooth(34, 4, edge)); }
    leaves = Math.max(leaves, 0.8 * smooth(0.62, 0.78, noise(x / 230 + 11, z / 230 + 5) + wob * 0.12)); return [earth, leaves * (1 - earth * 0.9), dark];
}
/** The ground outside rises towards the hills. */
export const rise = (x, z) => { const d = Math.max(Math.abs(x) - LAND.x, Math.abs(z) - LAND.z), up = Math.max(0, Math.min(1, (d - 560) / 1900)); return up * up * (240 + 260 * noise(x / 520 + 7, z / 520 + 3)) + (d > 60 ? smooth(60, 300, d) * 20 * (noise(x / 150 + 2, z / 150 + 9) - 0.4) : 0); };
function ground(group) {
    const lawn = tile(5, (c, r, S, wrap) => {
        c.fillStyle = '#87883f'; c.fillRect(0, 0, S, S); for (let i = 0; i < 70; i++) { const q = r(30, 100); wrap(r(0, S), r(0, S), q, () => blotch(c, q, ['rgba(104,118,48,0.45)', 'rgba(170,152,78,0.4)', 'rgba(88,98,40,0.4)'][i % 3])); }
        for (let i = 0; i < 12000; i++) { const a = r(0, TAU), l = r(5, 15), b = r(-0.6, 0.6); c.strokeStyle = `hsla(${r(44, 84)}, ${r(30, 54)}%, ${r(20, 58)}%, 0.62)`; c.lineWidth = r(0.8, 2); wrap(r(0, S), r(0, S), 16, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, Math.cos(a + b) * l, Math.sin(a + b) * l); c.stroke(); }); }
        for (let i = 0; i < 60; i++) { const q = r(2.4, 4.4); wrap(r(0, S), r(0, S), 9, () => { c.fillStyle = `hsl(${r(80, 104)}, 32%, ${r(28, 42)}%)`; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(Math.cos(k * 2.1) * q, Math.sin(k * 2.1) * q, q, 0, TAU); c.fill(); } }); }
        for (let i = 0; i < 26; i++) { const a = r(0, TAU), q = r(9, 15); wrap(r(0, S), r(0, S), 18, () => { c.rotate(a); c.fillStyle = `hsla(${r(18, 46)}, 62%, ${r(34, 52)}%, 0.8)`; leafShape(c, q * 2, i % 4); }); }
    }), litter = tile(6, (c, r, S, wrap) => {
        c.fillStyle = '#4d3219'; c.fillRect(0, 0, S, S); for (let i = 0; i < 1500; i++) { const a = r(0, TAU), q = r(26, 50), deep = i / 1500, k = i % 4, hue = [r(16, 30), r(34, 46), r(8, 18), r(24, 40)][Math.floor(r(0, 4))], light = mix(22, 50, deep) + r(-5, 7); wrap(r(0, S), r(0, S), q, () => { c.rotate(a); c.fillStyle = 'rgba(30,16,6,0.42)'; c.translate(2, 3); leafShape(c, q, k); c.translate(-2, -3); c.fillStyle = `hsl(${hue}, ${r(46, 68)}%, ${light}%)`; leafShape(c, q, k); c.strokeStyle = `hsla(${hue}, 50%, ${light - 16}%, 0.6)`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, q * 0.42); c.lineTo(0, -q * 0.36); for (let j = 0; j < 3; j++) for (const s of [-1, 1]) { c.moveTo(0, q * (0.2 - j * 0.16)); c.lineTo(s * q * 0.17, q * (0.08 - j * 0.16)); } c.stroke(); }); }
        for (let i = 0; i < 24; i++) { const a = r(0, TAU), l = r(20, 60); wrap(r(0, S), r(0, S), 64, () => { c.rotate(a); c.strokeStyle = '#33210f'; c.lineWidth = r(1.6, 3.4); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, 6, l, 0); c.moveTo(l * 0.5, 3); c.lineTo(l * 0.7, -9); c.stroke(); }); }
    }), earth = tile(9, (c, r, S, wrap) => {
        c.fillStyle = '#a58459'; c.fillRect(0, 0, S, S); for (let i = 0; i < 100; i++) { const q = r(20, 76); wrap(r(0, S), r(0, S), q, () => blotch(c, q, i % 2 ? 'rgba(122,94,58,0.4)' : 'rgba(200,170,122,0.38)')); } speckle(c, S, S, r, 7000, ['rgba(74,52,28,0.42)', 'rgba(238,214,170,0.42)'], 0.6, 2.1);
        for (let i = 0; i < 190; i++) { const q = r(2, 8), l = r(44, 72); wrap(r(0, S), r(0, S), 12, () => { c.fillStyle = 'rgba(60,40,20,0.5)'; c.beginPath(); c.ellipse(1.6, 2, q, q * 0.8, 0, 0, TAU); c.fill(); c.fillStyle = `hsl(36, 11%, ${l}%)`; c.beginPath(); c.ellipse(0, 0, q, q * 0.8, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,248,226,0.3)'; c.beginPath(); c.ellipse(-q * 0.2, -q * 0.25, q * 0.45, q * 0.3, 0, 0, TAU); c.fill(); }); } for (let i = 0; i < 300; i++) { const a = r(0, TAU), l = r(6, 16); c.strokeStyle = `hsla(50, 40%, ${r(36, 62)}%, 0.5)`; c.lineWidth = 1.3; wrap(r(0, S), r(0, S), 18, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); }); }
    });
    const N = quality().name === 'high' ? 768 : 512, canvas = document.createElement('canvas'); canvas.width = canvas.height = N; { const c = canvas.getContext('2d'), img = c.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const m = soil(((i + 0.5) / N * 2 - 1) * HALF, ((j + 0.5) / N * 2 - 1) * HALF), k = (j * N + i) * 4; for (let e = 0; e < 3; e++) img.data[k + e] = m[e] * 255; img.data[k + 3] = 255; } c.putImageData(img, 0, 0); }
    const mask = new THREE.CanvasTexture(canvas); mask.flipY = false; mask.colorSpace = THREE.NoColorSpace; mask.anisotropy = 4;
    const m = new THREE.MeshStandardMaterial({ map: lawn, roughness: 1, metalness: 0 });
    m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { uLitter: { value: litter }, uEarth: { value: earth }, uMask: { value: mask } });
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; uniform sampler2D uLitter, uEarth, uMask;').replace('#include <map_fragment>', /* glsl */`
            vec2 on = vAt / ${(2 * HALF).toFixed(1)} + 0.5; float here = 1.0 - smoothstep(0.46, 0.5, max(abs(on.x - 0.5), abs(on.y - 0.5))); vec3 k = texture2D(uMask, clamp(on, 0.002, 0.998)).rgb * here;
            vec3 wide = texture2D(map, vAt.yx / 2110.0).rgb, c = texture2D(map, vAt / 330.0).rgb; c *= mix(vec3(1.0), wide * vec3(1.9, 1.95, 3.6), 0.75) * vec3(0.66, 0.74, 0.72); float lum = dot(c, vec3(0.62, 0.62, 0.1));
            vec3 l = texture2D(uLitter, vAt / 300.0).rgb, far = texture2D(uLitter, vAt.yx / 1130.0).rgb; l *= (0.72 + far.r * 0.7) * vec3(0.66, 0.68, 0.72); vec3 e = texture2D(uEarth, vAt / 270.0).rgb * 0.74;
            c = mix(c, e, smoothstep(0.3, 0.66, k.r + (0.4 - lum) * 0.7)); c = mix(c, l, smoothstep(0.34, 0.6, k.g + (l.r - 0.4) * 0.5));
            c = mix(c, vec3(dot(c, vec3(0.5))) * vec3(1.35, 1.02, 0.5), 0.5 * smoothstep(${(1500 + MORE).toFixed(1)}, ${(3300 + MORE).toFixed(1)}, length(vAt)));
            diffuseColor.rgb *= c * (1.0 - 0.58 * k.b) * 1.12;`);
    };
    m.customProgramCacheKey = () => 'hillfort-ground';
    const n = 120, w = 3900 + MORE, g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const at = u => w * Math.sign(u) * (0.72 * Math.abs(u) + 0.28 * Math.abs(u) ** 3), x = at(P.getX(i)), z = at(P.getZ(i)); P.setXYZ(i, x, rise(x, z), z); } g.computeVertexNormals();
    const land = new THREE.Mesh(g, m); land.position.y = F; land.receiveShadow = true; group.add(land);
}

// --- Trees -----------------------------------------------------------------------------------------------------------------------------------
let skin = null;
const bark = () => skin = tex(512, 1024, (c, w, h) => {
    const r = stream(41); c.fillStyle = '#7d6549'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const x = r(0, w), y = r(-60, h), l = r(50, 190), q = r(6, 20), t = r(0, 1); for (const o of [-w, 0, w]) { c.fillStyle = `hsla(${r(24, 36)}, ${r(18, 30)}%, ${30 + 26 * t}%, 0.72)`; c.beginPath(); c.moveTo(x + o, y); c.bezierCurveTo(x + o + q, y + l * 0.2, x + o + q * 0.8, y + l * 0.8, x + o + 2, y + l); c.bezierCurveTo(x + o - q * 0.8, y + l * 0.7, x + o - q, y + l * 0.3, x + o, y); c.fill(); c.strokeStyle = 'rgba(34,22,12,0.62)'; c.lineWidth = r(1.4, 4); c.stroke(); c.strokeStyle = 'rgba(255,232,190,0.2)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + o - q * 0.4, y + l * 0.15); c.lineTo(x + o - q * 0.5, y + l * 0.7); c.stroke(); } }
    for (let i = 0; i < 90; i++) { const x = r(0, w), y = r(0, h), q = r(5, 20); c.fillStyle = ['rgba(170,178,134,0.55)', 'rgba(206,178,84,0.4)', 'rgba(150,164,120,0.5)'][i % 3]; for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x + r(-q, q), y + r(-q, q), q * r(0.2, 0.5), 0, TAU); c.fill(); } }
}, [1, 1]);
/** Grown things in one list: positions, normals, pictures, colours. */
const growth = () => ({ pos: [], nor: [], uv: [], col: [], ix: [] });
/** The same mesh in pieces, one for each part of the orchard: what is behind the camera is not drawn. The corners are shared. */
export function inParts(mesh, n = 4, size = LAND.x * 0.7) {
    const g = mesh.geometry, P = g.attributes.position, ix = g.index?.array ?? Uint32Array.from({ length: P.count }, (_, i) => i), lists = Array.from({ length: n * n }, () => []), out = new THREE.Group(), cell = v => Math.max(0, Math.min(n - 1, Math.floor((v / size + n / 2)))), box = new THREE.Box3(), v = new THREE.Vector3();
    for (let i = 0; i < ix.length; i += 3) lists[cell((P.getX(ix[i]) + P.getX(ix[i + 1]) + P.getX(ix[i + 2])) / 3) * n + cell((P.getZ(ix[i]) + P.getZ(ix[i + 1]) + P.getZ(ix[i + 2])) / 3)].push(ix[i], ix[i + 1], ix[i + 2]);
    for (const list of lists) { if (!list.length) continue; const part = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, a); part.setIndex(list); box.makeEmpty(); for (const i of list) box.expandByPoint(v.fromBufferAttribute(P, i)); part.boundingBox = box.clone(); part.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(part, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.userData.noHit = mesh.userData.noHit; out.add(m); }
    return out;
}
function meshOf(G, material) { const g = new THREE.BufferGeometry(); for (const [name, a, n] of [['position', G.pos, 3], ['normal', G.nor, 3], ['uv', G.uv, 2], ['color', G.col, 3]]) if (a.length) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n)); g.setIndex(G.ix); if (!G.nor.length) g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.userData.noHit = true; return m; }
/** A limb through points [x, y, z, r], ridged like old bark, mossy where it is low and on one side. `roots`: it spreads over the ground. */
function limb(G, pts, sides, rows, seed, roots = 0) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), at = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), first = G.pos.length / 3, c = new THREE.Color(), moss = raw(0x86964a); let run = 0; const was = new THREE.Vector3();
    for (let j = 0; j <= rows; j++) {
        const v = j / rows, u = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), r0 = mix(pts[i][3], pts[i + 1][3], u - i); curve.getPoint(v, at); curve.getTangent(v, t); a.set(1, 0, 0).addScaledVector(t, -t.x).normalize(); if (Math.abs(t.x) > 0.9) a.set(0, 0, 1).addScaledVector(t, -t.z).normalize(); b.crossVectors(t, a); if (j) run += was.distanceTo(at); was.copy(at); const low = roots ? Math.max(0, 1 - v * 3.4) : 0;
        for (let k = 0; k <= sides; k++) { const w = k / sides * TAU, lobe = roots ? low * low * (0.35 + 0.95 * Math.max(0, Math.cos(w * roots + seed)) ** 2) : 0, q = r0 * (1 + lobe + 0.13 * (noise(Math.cos(w) * 2.6 + seed, Math.sin(w) * 2.6 + run / 150) - 0.5) + 0.055 * Math.sin(w * 9 + seed + run / 90)), x = at.x + (a.x * Math.cos(w) + b.x * Math.sin(w)) * q, y = at.y + (a.y * Math.cos(w) + b.y * Math.sin(w)) * q, z = at.z + (a.z * Math.cos(w) + b.z * Math.sin(w)) * q; G.pos.push(x, y, z); G.uv.push(Math.round(Math.max(1, r0 * TAU / 260)) * k / sides, run / 520); const m = Math.min(0.85, Math.max(0, 1.25 * noise(x / 60 + 5, y / 90 + z / 60) - 0.35 + (roots ? 0.55 * (1 - v * 2.2) : 0) + 0.25 * Math.cos(w))); c.setRGB(1, 0.96, 0.9).lerp(moss, m * 0.75).multiplyScalar(0.72 + 0.28 * Math.min(1, v * 6 + (roots ? 0 : 1))); G.col.push(c.r, c.g, c.b); }
    }
    for (let j = 0; j < rows; j++) for (let k = 0; k < sides; k++) { const q = first + j * (sides + 1) + k, o = q + sides + 1; G.ix.push(q, q + 1, o, q + 1, o + 1, o); }
}
let spray = null;
const SPRAY = () => spray ??= tex(1024, 1024, (c, w) => {
    const r = stream(23), S = w / 2; c.clearRect(0, 0, w, w); for (let n = 0; n < 4; n++) { c.save(); c.translate((n % 2) * S + S / 2, Math.floor(n / 2) * S + S / 2); c.lineCap = 'round'; c.strokeStyle = '#6a5038'; for (let b = 0; b < 5; b++) { const a = b * 1.26 + n; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a + 0.3) * S * 0.2, Math.sin(a + 0.3) * S * 0.2, Math.cos(a) * S * 0.38, Math.sin(a) * S * 0.38); c.stroke(); }
        for (let i = 0; i < 74; i++) { const a = r(0, TAU), d = S * 0.38 * Math.sqrt(r(0, 1)), q = S * r(0.13, 0.2), l = mix(56, 100, i / 74) + r(-7, 0); c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(a + Math.PI / 2 + r(-0.8, 0.8)); c.fillStyle = `hsl(${r(36, 56)}, ${r(10, 34)}%, ${l * 0.93}%)`; leafShape(c, q, n % 2 ? 3 : 1); c.strokeStyle = `hsla(30, 30%, ${l * 0.6}%, 0.7)`; c.lineWidth = 2; c.beginPath(); c.moveTo(0, q * 0.4); c.lineTo(0, -q * 0.38); c.stroke(); c.restore(); } c.restore(); }
});
/** A cloud of leaf cards round (x, y, z), lit as the round shape they make. */
function cloud(G, r, x, y, z, q, n, size, tints) {
    const d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Color(), base = raw(tints[Math.floor(r(0, tints.length))]), other = raw(tints[Math.floor(r(0, tints.length))]);
    for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, w = i * 2.4 + r(-0.3, 0.3), e = Math.sqrt(1 - h * h), k = q * r(0.55, 1.05), s = size * r(0.7, 1.25), first = G.pos.length / 3, cell = Math.floor(r(0, 4)); d.set(Math.cos(w) * e, h, Math.sin(w) * e); a.set(r(-1, 1), r(-1, 1), r(-1, 1)).cross(d).normalize(); b.crossVectors(d, a); c.copy(base).lerp(other, r(0, 0.8)).multiplyScalar(0.62 + 0.3 * (h + 1) / 2 + r(0, 0.34)); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { G.pos.push(x + d.x * k + (a.x * u + b.x * v) * s, y + d.y * k * 0.8 + (a.y * u + b.y * v) * s, z + d.z * k + (a.z * u + b.z * v) * s); G.nor.push(d.x * 0.7, d.y * 0.7 + 0.5, d.z * 0.7); G.uv.push((cell % 2 + (u + 1) / 2) / 2, (Math.floor(cell / 2) + (v + 1) / 2) / 2); G.col.push(c.r, c.g, c.b); } G.ix.push(first, first + 1, first + 2, first, first + 2, first + 3); }
}
function trees(group) {
    const r = stream(91), W = growth(), L = growth(), A = growth(), k = many(), apple = (x, y, z, q, red) => { const first = A.pos.length / 3, c = new THREE.Color(), deep = raw(red ? 0xc8281e : 0xe0a030), pale = raw(0xf0d060); for (let j = 0; j <= 6; j++) for (let i = 0; i <= 9; i++) { const v = j / 6 * Math.PI, u = i / 9 * TAU, e = q * (1 - 0.16 * Math.cos(v) ** 8); A.pos.push(x + Math.sin(v) * Math.cos(u) * e, y + Math.cos(v) * e * 0.92, z + Math.sin(v) * Math.sin(u) * e); c.copy(deep).lerp(pale, Math.max(0, 0.5 * Math.cos(u) - 0.1)); A.col.push(c.r, c.g, c.b); if (i < 9 && j < 6) { const o = first + j * 10 + i; A.ix.push(o, o + 1, o + 10, o + 1, o + 11, o + 10); } } };
    for (const [n, { x, z, s }] of TREE_SPOTS.entries()) {
        const y = rise(x, z) - 14, lx = r(-90, 90), lz = r(-90, 90), H = 640 * s, R = 84 * s; limb(W, [[x, y, z, R * 1.12], [x + lx * 0.2, y + H * 0.3, z + lz * 0.2, R * 0.92], [x + lx * 0.7, y + H * 0.7, z + lz * 0.6, R * 0.84], [x + lx, y + H, z + lz, R * 0.8]], 36, 34, n * 3.1, 6);
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + n, q = r(300, 420) * s; limb(W, [[x + lx * 0.85, y + H * 0.84, z + lz * 0.8, R * 0.5], [x + lx + Math.sin(a) * q * 0.45, y + H * 1.12, z + lz + Math.cos(a) * q * 0.45, R * 0.34], [x + lx + Math.sin(a) * q, y + H * (1.22 + 0.1 * (i % 3)), z + lz + Math.cos(a) * q, R * 0.14]], 11, 10, i + n); for (const [e, up] of [[1, 1.25], [0.6, 1.36]]) cloud(L, r, x + lx + Math.sin(a) * q * e, y + H * up, z + lz + Math.cos(a) * q * e, 190 * s, Math.round(64 * k), 74 * s, AUTUMN); }
        // A bough that hangs low over the fence or the meadow, with what is left of the apples
        for (const o of [0, 2.3]) { const a = Math.atan2(-x, -z) + (n % 2 ? 0.9 : -0.9) + o, q = 430 * s, pts = [[0.02, 0.62, 0.34], [0.35, 0.78, 0.24], [0.72, 0.7, 0.15], [1, 0.52, 0.06]].map(([e, up, w]) => [x + lx * up + Math.sin(a) * q * e, y + H * up, z + lz * up + Math.cos(a) * q * e, R * w]); limb(W, pts, 10, 14, n + o); for (const [e, up, w] of [[0.55, 0.78, 92], [0.8, 0.68, 100], [1.02, 0.54, 84]]) { const px = x + lx * up + Math.sin(a) * q * e, pz = z + lz * up + Math.cos(a) * q * e; cloud(L, r, px, y + H * up, pz, w * s, Math.round(34 * k), 46 * s, AUTUMN); for (let i = 0; i < 4; i++) apple(px + r(-46, 46), y + H * up - r(26, 62) * s, pz + r(-46, 46), 21, (i + n) % 3); } }
        for (let i = 0; i < 9; i++) { const a = r(0, TAU), d = r(170, 420) * s, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (Math.abs(px) < LAND.x + 40 && Math.abs(pz) < LAND.z + 40) continue; apple(px, rise(px, pz) + 17, pz, 21, i % 3); }
    }
    // The rows of the orchard behind them, each plainer than these
    const far = Math.ceil((3900 + MORE) / 800); for (let i = -far; i <= far; i++) for (let j = -far; j <= far; j++) { const x = i * 800 + r(-110, 110), z = j * 800 + r(-110, 110), d = Math.max(Math.abs(x), Math.abs(z)); if (d < 2450 + MORE || Math.hypot(x, z) > 3900 + MORE) continue; const s = r(0.7, 1), y = rise(x, z) - 10, H = 420 * s; limb(W, [[x, y, z, 62 * s], [x + r(-20, 20), y + H * 0.5, z, 46 * s], [x + r(-50, 50), y + H, z, 42 * s]], 10, 8, i * 7 + j, 5); for (let n = 0; n < 4; n++) { const a = n * 1.57 + i; limb(W, [[x, y + H * 0.8, z, 24 * s], [x + Math.sin(a) * 120 * s, y + H * 1.16, z + Math.cos(a) * 120 * s, 15 * s], [x + Math.sin(a) * 210 * s, y + H * 1.3, z + Math.cos(a) * 210 * s, 5 * s]], 5, 4, n); } for (let n = 0; n < 8; n++) { const a = n * 2.4, q = Math.sqrt(n / 8) * 250 * s; cloud(L, r, x + Math.sin(a) * q, y + H * (1.2 + 0.28 * ((n * 0.618) % 1)) - q * 0.14, z + Math.cos(a) * q, 130 * s, Math.round(22 * k), 76 * s, AUTUMN); } }
    group.add(inParts(meshOf(W, new THREE.MeshStandardMaterial({ map: bark(), vertexColors: true, roughness: 0.95 }))));
    spray = null; const leafy = new THREE.MeshStandardMaterial({ map: SPRAY(), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }); leafy.onBeforeCompile = evenLit; group.add(inParts(meshOf(L, leafy)), inParts(meshOf(A, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }))));
}

// --- Drawn by the hundred ------------------------------------------------------------------------------------------------------------------------
const M = () => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), s: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color() });
/** One drawing for each of the squares of the land, so that what is behind the camera costs nothing. list: [{ x, y, z, rx, ry, rz, s, h, c }] */
export function scattered(group, geometry, material, list, { side = 1400, shadow = false } = {}) {
    const t = M(), squares = new Map(); for (const o of list) { const k = `${Math.floor(o.x / side)},${Math.floor(o.z / side)}`; if (!squares.has(k)) squares.set(k, []); squares.get(k).push(o); }
    for (const own of squares.values()) { const mesh = new THREE.InstancedMesh(geometry, material, own.length); own.forEach((o, i) => { t.e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); mesh.setMatrixAt(i, t.m.compose(t.v.set(o.x, F + (o.y ?? 0), o.z), t.q.setFromEuler(t.e), t.s.set(o.s, o.s * (o.h ?? 1), o.s))); mesh.setColorAt(i, typeof o.c === 'number' ? t.c.copy(raw(o.c)).multiplyScalar(o.k ?? 1) : t.c.setRGB(...o.c)); }); mesh.receiveShadow = true; mesh.castShadow = shadow; mesh.userData.noHit = true; mesh.computeBoundingSphere(); group.add(mesh); }
}
/** Blades that stand in a bunch; `wide`: fern-like. */
function bunch(n, high, out, thick) { const P = [], N = [], C = []; for (let i = 0; i < n; i++) { const a = i * 2.4, d = out * (0.25 + 0.75 * ((i * 0.618) % 1)), x = Math.sin(a) * d * 0.5, z = Math.cos(a) * d * 0.5, b = a + 1.2, cx = Math.cos(b) * thick, cz = -Math.sin(b) * thick, h = high * (0.72 + 0.28 * Math.sin(i * 5)), mx = x + Math.sin(a) * d * 0.4, mz = z + Math.cos(a) * d * 0.4; P.push(x - cx, 0, z - cz, x + cx, 0, z + cz, mx + cx * 0.7, h * 0.6, mz + cz * 0.7, x - cx, 0, z - cz, mx + cx * 0.7, h * 0.6, mz + cz * 0.7, mx - cx * 0.7, h * 0.6, mz - cz * 0.7, mx - cx * 0.7, h * 0.6, mz - cz * 0.7, mx + cx * 0.7, h * 0.6, mz + cz * 0.7, x + Math.sin(a) * d * 1.3, h, z + Math.cos(a) * d * 1.3); for (const k of [0.5, 0.5, 0.86, 0.5, 0.86, 0.86, 0.86, 0.86, 1.2]) { N.push(0, 1, 0); C.push(k, k, k * 0.9); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; }
function meadow(group) {
    const r = stream(61), k = many(), tone = () => { const h = r(0, 1); return [mix(0.3, 0.6, h), mix(0.4, 0.52, h), mix(0.13, 0.22, h)]; }, inOrOut = (x, z) => Math.abs(x) < LAND.x && Math.abs(z) < LAND.z;
    const green = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); green.onBeforeCompile = swaying(sway);
    const low = [], tall = []; for (let i = 0; i < 11000 * k * AREA; i++) { const x = r(-LAND.x, LAND.x), z = r(-LAND.z, LAND.z), thick = noise(x / 130 + 7, z / 130 + 7); if (r(0, 1) > 0.25 + thick || !clear(x, z, 42) || PADS.some(p => Math.hypot(p.x - x, p.z - z) < 96)) continue; low.push({ x, z, ry: r(0, TAU), s: r(0.6, 1.15), h: r(0.7, 1.2), c: tone() }); }
    for (let i = 0; i < 5200 * k * AREA; i++) { const far = i % 3 === 0, x = r(-1, 1) * (far ? 2700 + MORE : LAND.x + 420), z = r(-1, 1) * (far ? 2700 + MORE : LAND.z + 420), edge = Math.min(Math.abs(Math.abs(x) - LAND.x), Math.abs(Math.abs(z) - LAND.z)); if (inOrOut(x, z) ? edge > 46 : TREE_SPOTS.some(t => Math.hypot(t.x - x, t.z - z) < 190 * t.s)) continue; if (Math.abs(x - NODES.gate[0]) < 110 && z < -LAND.z) continue; tall.push({ x, y: rise(x, z) - 1, z, ry: r(0, TAU), s: r(1.3, 2.5), h: r(0.9, 1.3), c: tone() }); }
    scattered(group, bunch(8, 19, 7, 1.15), green, low); scattered(group, bunch(8, 22, 8, 1), green, tall);
    // Ferns turned brown, heather, late asters
    const fern = [], heath = []; for (let i = 0; i < 620 * k * AREA; i++) { const x = r(-2200 - MORE, 2200 + MORE), z = r(-2200 - MORE, 2200 + MORE), own = inOrOut(x, z); if (own && (!clear(x, z, 66) || PADS.some(p => Math.hypot(p.x - x, p.z - z) < 112))) continue; if (!own && Math.abs(x - NODES.gate[0]) < 130 && z < -LAND.z) continue; const s = own ? r(0.8, 1.3) : r(1.6, 3); if (noise(x / 260 + 30, z / 260) > 0.52) fern.push({ x, y: own ? 0 : rise(x, z), z, ry: r(0, TAU), s, c: [[0.74, 0.44, 0.16], [0.6, 0.56, 0.2], [0.82, 0.58, 0.2]][i % 3] }); else for (let n = 0; n < 4; n++) heath.push({ x: x + r(-24, 24) * s, y: own ? 0 : rise(x, z), z: z + r(-24, 24) * s, ry: r(0, TAU), s: s * r(0.6, 1), c: [[0.72, 0.42, 0.66], [0.84, 0.56, 0.72], [0.9, 0.86, 0.92], [0.56, 0.44, 0.78]][Math.floor(r(0, 4))] }); }
    scattered(group, bunch(11, 24, 24, 3.6), green, fern); scattered(group, flowers(), green, heath);
    // Leaves on the grass and on the road
    const t = tex(512, 512, (c, w) => { const S = w / 2; c.clearRect(0, 0, w, w); for (let n = 0; n < 4; n++) { c.save(); c.translate((n % 2) * S + S / 2, Math.floor(n / 2) * S + S / 2); c.fillStyle = '#ffffff'; leafShape(c, S, n); c.globalCompositeOperation = 'source-atop'; for (let k = 0; k < 30; k++) { c.fillStyle = k % 2 ? 'rgba(120,50,10,0.16)' : 'rgba(255,240,170,0.2)'; c.beginPath(); c.arc(r(-S / 2, S / 2), r(-S / 2, S / 2), r(5, 28), 0, TAU); c.fill(); } c.strokeStyle = 'rgba(90,50,20,0.5)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, S * 0.5); c.lineTo(0, -S * 0.42); for (let k = 0; k < 6; k++) for (const d of [-1, 1]) { c.moveTo(0, S * (0.3 - k * 0.11)); c.lineTo(d * S * 0.3, S * (0.16 - k * 0.11)); } c.stroke(); c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#8a5a30'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, S * 0.3); c.lineTo(5, S * 0.48); c.stroke(); c.restore(); } });
    const look = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide }); look.onBeforeCompile = evenLit;
    for (let n = 0; n < 4; n++) {
        const g = new THREE.PlaneGeometry(1, 1, 2, 2).rotateX(-Math.PI / 2), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, 0.5 * (P.getX(i) ** 2 + 0.6 * P.getZ(i) ** 2)); uv.setXY(i, (n % 2 + uv.getX(i)) / 2, (1 - Math.floor(n / 2) + uv.getY(i)) / 2); } g.computeVertexNormals();
        const list = []; for (let i = 0; i < 1050 * k * AREA; i++) { const out = i % 3 === 0, x = r(-1, 1) * (out ? 2300 + MORE : LAND.x), z = r(-1, 1) * (out ? 2300 + MORE : LAND.z), own = inOrOut(x, z); if (own && (Math.hypot(x, z) < FORT.r + 8 || (offRoad(x, z) < 30 && i % 7))) continue; list.push({ x, y: (own ? 0 : rise(x, z)) + 1.4 + r(0, 1.6), z, rx: r(-0.24, 0.24), ry: r(0, TAU), rz: r(-0.24, 0.24), s: r(14, 30), c: AUTUMN[Math.floor(r(0, AUTUMN.length))], k: r(0.68, 1.02) }); } scattered(group, g, look, list, { side: 1800 });
    }
}
function flowers() { const P = [], N = [], C = []; for (let i = 0; i < 6; i++) { const a = i * 2.4, d = 3 + (i * 3.7) % 7, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 10 + (i * 5) % 9; const push = (pts, c) => { for (const v of pts) { P.push(...v); N.push(0, 1, 0); C.push(...c); } }; push([[x - 0.6, 0, z], [x + 0.6, 0, z], [x, h, z]], [0.5, 0.8, 0.3]); for (let k = 0; k < 6; k++) { const b = k * TAU / 6, e = b + 0.8; push([[x, h, z], [x + Math.sin(b) * 3, h + 1, z + Math.cos(b) * 3], [x + Math.sin(e) * 3, h + 1, z + Math.cos(e) * 3]], [1.1, 1.1, 1.1]); } push([[x - 1, h + 1.2, z - 1], [x + 1, h + 1.2, z - 1], [x, h + 1.2, z + 1.2]], [1.3, 1.5, 0.3]); } const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3)); return g; }

/** What the two apple trees in the middle of it all are made of: limb(points, sides, rows, roots) and leaves(x, y, z, radius, n) → { wood, crown }: meshes. */
export function appleTree(seed) {
    const r = stream(seed), W = growth(), L = growth(); let n = seed;
    return {
        limb: (pts, sides = 12, rows = 12, roots = 0) => limb(W, pts.map(([x, y, z, q]) => [x, y + F, z, q]), sides, rows, n++, roots), leaves: (x, y, z, q, k) => cloud(L, r, x, y + F, z, q, Math.round(k * many()), 21, AUTUMN),
        done() { const leafy = new THREE.MeshStandardMaterial({ map: SPRAY(), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, transparent: true }); leafy.onBeforeCompile = evenLit; return { wood: meshOf(W, new THREE.MeshStandardMaterial({ map: skin, vertexColors: true, roughness: 0.95 })), crown: meshOf(L, leafy) }; },
    };
}
export function buildLand(group) { sky(group); ground(group); trees(group); meadow(group); }
