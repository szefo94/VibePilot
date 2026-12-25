/**
 * The scrapyard as it stands before anything moves: a fence of odd sheets of iron, mountains of scrap behind it, stacks of cars, the weighbridge, three
 * stacks of tyres, the heap, the hut, a road that leads to town. The press, the gate and the display are in scrapPlay.js; the measures in scrapMap.js.
 *
 *   buildScrap   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { ball, canvasTexture, cushion, cyl, groundShade, inside, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { BOARD, GATE, HEAP, HUT, LAND, PRESS, SCALE, TYRE, TYRES } from './scrapMap.js';

const F = groundLevel, TAU = Math.PI * 2, FAR = 3200, IRON = 0x6b737c, STEEL = 0xaeb8c2, RUST = 0xa85a32, DARK = 0x2a2e35, RUBBER = 0x2b2d31, YELLOW = 0xf6c12a, CREAM = 0xf4ead4, WOOD = 0x8f6a45;
const PAINT = [0xc8503c, 0x4a7ab8, 0xd8a83a, 0x5f9a78, 0xe0ddd2, 0x7a5a8a, 0x3f8a92, 0xb86a3a], SHEETS = [0x8a9a94, 0x9c6a4a, 0x7f8f9c, 0xa87a54, 0x6f8a7e, 0xb09a7a];

function ground(group) {
    const map = canvasTexture(1024, 1024, (c, w, h) => { const r = stream(9); c.fillStyle = '#a58a68'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 5200, ['rgba(110,86,58,0.24)', 'rgba(214,190,150,0.3)', 'rgba(90,74,60,0.2)', 'rgba(168,96,52,0.22)'], 0.8, 4.4); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${i % 2 ? '120,92,64' : '190,164,126'},0.14)`; c.beginPath(); c.ellipse(r(0, w), r(0, h), r(40, 150), r(30, 90), r(0, 3), 0, TAU); c.fill(); } }, [1, 1]);
    const g = new THREE.PlaneGeometry(FAR * 2, FAR * 2), uv = g.attributes.uv, m = new THREE.Mesh(g, surface(map, 0.96)); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * FAR / 260, uv.getY(i) * FAR / 260); m.rotation.x = -Math.PI / 2; m.position.y = F; m.receiveShadow = true; group.add(m);
    // Ruts of a thousand wheels, oil, and what has always lain there
    const marks = canvasTexture(1024, 1024, (c, w, h) => {
        const r = stream(4), at = (x, z) => [(x / LAND.x / 2 + 0.5) * w, (z / LAND.z / 2 + 0.5) * h]; c.lineCap = 'round';
        for (const line of [[[0, -500], [0, -100], [0, 520]], [[0, -60], [160, 40], [240, 40]], [[0, 0], [-180, -140], [-300, -270]], [[20, 220], [200, 260], [400, 340]]]) for (const off of [-15, 15]) for (let k = 0; k < 2; k++) { c.strokeStyle = 'rgba(82,62,44,0.2)'; c.lineWidth = 11 - k * 5; c.beginPath(); const [a, b, d] = line.map(([x, z]) => at(x + off, z)); c.moveTo(...a); c.quadraticCurveTo(...b, ...d); c.stroke(); }
        for (let i = 0; i < 15; i++) { const [x, y] = [r(60, w - 60), r(60, h - 60)], s = r(14, 44), q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(30,26,34,0.5)'); q.addColorStop(0.7, 'rgba(40,34,40,0.32)'); q.addColorStop(1, 'rgba(40,34,40,0)'); c.fillStyle = q; c.fillRect(x - s, y - s, s * 2, s * 2); }
        for (let i = 0; i < 130; i++) { c.strokeStyle = ['rgba(180,186,190,0.8)', 'rgba(150,84,48,0.8)', 'rgba(70,72,78,0.7)'][i % 3]; c.lineWidth = r(1, 2.4); const x = r(0, w), y = r(0, h), a = r(0, 6.3), l = r(3, 9); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    }), over = sheet(LAND.x * 2, LAND.z * 2, new THREE.MeshStandardMaterial({ map: marks, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 0, 0.5, 0); over.scale.y = -1; over.material.side = THREE.DoubleSide; group.add(over);
    const road = canvasTexture(256, 512, (c, w, h) => { const r = stream(12); c.fillStyle = '#6d6a68'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 2600, ['rgba(40,40,44,0.25)', 'rgba(150,146,140,0.25)'], 0.6, 2); c.fillStyle = '#e8dcc0'; for (let i = 0; i < 4; i++) c.fillRect(w / 2 - 6, i * 128 + 30, 12, 66); }, [1, 9]); group.add(sheet(170, 1500, surface(road, 0.95), 0, 1.2, GATE.z + 760));
}
/** A car nobody drives any more, 150 long, with its middle at the origin of the placer. */
function car(t, color, dy = 0, flat = 1) {
    const f = { sy: flat }; t(cushion(64, 26, 146, 9, 2), color, 0, 22 * flat + dy, 0, f); t(cushion(54, 26, 74, 9, 2), color, 0, 44 * flat + dy, -6, f); t(cushion(56, 17, 60, 4), 0x37424c, 0, 45 * flat + dy, -6, f); t(cushion(46, 17, 76, 4), 0x37424c, 0, 45 * flat + dy, -6, f); for (const z of [-73, 73]) t(cushion(60, 7, 6, 2.4), STEEL, 0, 15 * flat + dy, z, f); for (const s of [-1, 1]) t(cyl(6, 6, 4, 14), 0xf6eecb, s * 22, 25 * flat + dy, 72, { rx: Math.PI / 2 });
}
function tyres(matt) {
    TYRES.forEach((o, k) => { const r = stream(30 + k), n = 5, h = TYRE.h / n; for (let i = 0; i < n; i++) { const t = inside(matt, o.x + r(-3, 3), i * h, o.z + r(-3, 3), { ry: r(0, 6) }); t(new THREE.TorusGeometry(TYRE.r - 12, 11.6, 12, 34), i % 2 ? RUBBER : 0x33353a, 0, h / 2, 0, { rx: Math.PI / 2, sz: 0.68 }); for (let q = 0; q < 20; q++) t(cushion(5, h * 0.7, 3, 0.8), 0x1d1f22, Math.sin(q * TAU / 20) * (TYRE.r - 1.6), h / 2, Math.cos(q * TAU / 20) * (TYRE.r - 1.6), { ry: q * TAU / 20 }); if (i === 2) t(new THREE.TorusGeometry(TYRE.r - 8, 7.5, 8, 34), 0xe8e4da, 0, h / 2, 0, { rx: Math.PI / 2, sz: 0.5 }); } });
}
/** One odd piece of scrap. */
function piece(t, k, x, y, z, r) {
    const c = PAINT[(k * 5) % 8], turn = { rx: r(-1, 1), ry: r(0, 6), rz: r(-1, 1) };
    if (k % 7 === 0) t(new THREE.TorusGeometry(13, 5, 8, 20), RUBBER, x, y, z, turn); else if (k % 7 === 1) t(cyl(4, 4, r(40, 74), 10), STEEL, x, y, z, turn); else if (k % 7 === 2) t(cushion(r(26, 44), r(20, 32), r(22, 34), 4), c, x, y, z, turn); else if (k % 7 === 3) t(cushion(r(36, 56), 4, r(26, 44), 2, 2), c, x, y, z, turn);
    else if (k % 7 === 4) t(cyl(11, 11, 28, 18), k % 2 ? RUST : c, x, y, z, turn); else if (k % 7 === 5) t(new THREE.TorusGeometry(10, 3, 8, 8), IRON, x, y, z, turn); else t(cushion(r(40, 66), 7, 7, 1), RUST, x, y, z, turn);
}
function heap(matt) { const r = stream(77), t = inside(matt, HEAP.x, 0, HEAP.z); t(ball(HEAP.r, 24), 0x7a5a42, 0, 0, 0, { sy: 0.66 }); for (let k = 0; k < 74; k++) { const a = k * 2.399963, d = Math.sqrt((k + 0.5) / 74) * (HEAP.r - 8), y = Math.sqrt(Math.max(0, 1 - (d / HEAP.r) ** 2)) * HEAP.r * 0.66; piece(t, k, Math.sin(a) * d, y + r(-2, 6), Math.cos(a) * d, r); } }
function fence(matt) {
    const r = stream(21), side = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), n = Math.round(l / 78); for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, h = r(70, 92), t = inside(matt, x0 + (x1 - x0) * q, 0, z0 + (z1 - z0) * q, { ry }), c = SHEETS[Math.floor(r(0, 6))]; for (let k = 0; k < 9; k++) t(cushion(l / n / 9 + 1.4, h, 3 + (k % 2) * 2.4, 1.6), c, (k - 4) * l / n / 9, h / 2, 0, {}); if (i % 3 === 1) t(cushion(r(20, 40), r(18, 30), 3, 1), SHEETS[(i * 5) % 6], r(-14, 14), r(20, 50), i % 2 ? 4 : -4, { rz: r(-0.2, 0.2) }); t(cushion(6, 98, 6, 1.6), WOOD, -l / n / 2, 49, 0); } };
    const X = LAND.x + 8, Z = LAND.z + 6, g = GATE.w / 2 + 8; side(-X, -Z, X, -Z); side(-X, -Z, -X, Z); side(X, Z, X, -Z); side(-X, Z, -g, Z); side(g, Z, X, Z); for (const s of [-1, 1]) { const t = inside(matt, s * g, 0, GATE.z); t(cushion(13, 124, 13, 3), IRON, 0, 62); t(ball(9, 16), YELLOW, 0, 128); }
}
function beyond(matt) { // mountains of it on the other side of the fence, and cars on top of one another
    const r = stream(55); for (const [x, z, s, h] of [[-860, -420, 210, 190], [-900, 120, 240, 260], [860, -300, 230, 240], [900, 260, 190, 170], [-420, -860, 240, 210], [330, -880, 250, 250], [-520, 830, 170, 130], [560, 860, 190, 150]]) { const t = inside(matt, x, 0, z); t(ball(s, 22), 0x8a6a52, 0, 0, 0, { sy: h / s }); for (let k = 0; k < 60; k++) { const a = k * 2.399963, d = Math.sqrt((k + 0.5) / 60) * s * 0.94, y = Math.sqrt(1 - (d / s) ** 2) * h; piece(inside(matt, x + Math.sin(a) * d, y + 4, z + Math.cos(a) * d, { s: 1.7, ry: a }), k, 0, 0, 0, r); } }
    for (const [x, z, ry, n] of [[-700, -230, 0.1, 4], [-710, 330, -0.1, 3], [700, 60, 0.06, 4], [715, -60, 3.1, 3], [-120, -640, 1.6, 3], [90, -650, 1.5, 4], [-300, 640, 1.6, 3], [340, 650, 1.55, 2]]) for (let i = 0; i < n; i++) car(inside(matt, x + r(-5, 5), 0, z + r(-6, 6), { ry: ry + r(-0.08, 0.08), rz: r(-0.03, 0.03) }), PAINT[Math.floor(r(0, 8))], i * 40, 0.72);
    const t = inside(matt, -60, 0, 1350); for (let i = 0; i < 9; i++) { const x = (i - 4) * 210, h = 120 + (i * 53) % 110; if (Math.abs(x + 60) < 130) continue; t(cushion(150, h, 110, 3), PAINT[(i * 3) % 8], x, h / 2, (i % 3) * 60); t(cyl(20, 118, 70, 4), 0xa8503a, x, h + 34, (i % 3) * 60, { ry: Math.PI / 4 }); } // the town
}
function things(group, matt) {
    // The weighbridge: a plate one drives onto
    let t = inside(matt, SCALE.x, 0, SCALE.z); t(cushion(SCALE.half * 2 + 14, 3, SCALE.half * 2 + 14, 1.2), YELLOW, 0, 0.6); t(cushion(SCALE.half * 2 + 4, 3.4, SCALE.half * 2 + 4, 1), 0x59626b, 0, 1); for (const o of SCALE.slots) t(cyl(22, 22, 0.8, 30), 0x6c7680, o.x - SCALE.x, 2.6, o.z - SCALE.z); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) t(cushion(9, 0.8, 5, 0.3), DARK, -56 + i * 16, 2.8, s * 66, { ry: 0.6 });
    t = inside(matt, BOARD.x, 0, BOARD.z); for (const s of [-1, 1]) t(cyl(4, 5, 82, 12), IRON, s * 5, 40, 0); t(cushion(24, 5, 24, 2), DARK, 0, 2); t(tube([[0, 4, -8], [-50, 3, -50], [SCALE.x - BOARD.x + 70, 3, SCALE.z - BOARD.z + 20]], 1.4, 18, 6), DARK);
    // The hut, with a chimney and a bench
    t = inside(matt, HUT.x, 0, HUT.z); t(cushion(HUT.w, 78, HUT.d, 3), 0x8fb0a4, 0, 40); t(cushion(HUT.w + 18, 6, HUT.d + 22, 2), 0x7a4a38, 0, 83, 0, { rx: 0.09 }); t(cushion(34, 58, 4, 1.4), 0x6a4a36, 30, 30, -HUT.d / 2 - 1); t(ball(2, 8), YELLOW, 20, 30, -HUT.d / 2 - 4); t(cushion(44, 30, 4, 1.4), CREAM, -26, 48, -HUT.d / 2 - 1); t(cushion(38, 24, 5, 1), 0x9fd0de, -26, 48, -HUT.d / 2 - 1); t(cushion(2, 24, 6, 0.6), CREAM, -26, 48, -HUT.d / 2 - 1); t(cyl(5, 5, 36, 12), IRON, 44, 98, 14); t(cyl(8, 6, 5, 12), DARK, 44, 117, 14); t(cushion(46, 4, 14, 1.4), WOOD, -28, 17, -HUT.d / 2 - 13); for (const s of [-1, 1]) t(cushion(4, 16, 12, 1), DARK, -28 + s * 18, 8, -HUT.d / 2 - 13);
    // The press gets its current from a pole
    t = inside(matt, PRESS.x + 130, 0, PRESS.z + 60); t(cyl(5, 6, 210, 12), WOOD, 0, 105); t(cushion(60, 6, 6, 1.4), WOOD, 0, 196); for (const s of [-1, 1]) t(cyl(3, 4, 8, 10), 0xe8e4da, s * 24, 203); t(tube([[0, 190, 0], [-34, 120, -14], [-62, 60, -30]], 1.3, 14, 6), DARK); t(tube([[24, 206, 0], [170, 170, 60], [420, 220, 160]], 0.9, 18, 5), DARK);
    const text = (s, w, h, bg, ink, font) => surface(canvasTexture(w, h, c => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = ink; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, h / 2 + 4); }), 0.8);
    group.add(sheet(112, 26, text('SKUP ZŁOMU', 512, 118, '#f4ead4', '#8a3a28', 'bold 66px sans-serif'), HUT.x - 4, 74, HUT.z - HUT.d / 2 - 3.4, { rx: 0, ry: Math.PI })); group.add(sheet(74, 24, text('WAGA', 256, 84, '#f6c12a', '#2a2e35', 'bold 56px sans-serif'), SCALE.x, 2.95, SCALE.z - 48, { rx: -Math.PI / 2, ry: Math.PI }));
}
export function buildScrap() {
    const group = new THREE.Group(), matt = []; ground(group); fence(matt); beyond(matt); tyres(matt); heap(matt); things(group, matt);
    const m = new THREE.Mesh(groundShade(bake(matt), 40, 0.74), kitMaterial({ flatShading: false, metalness: 0.06, roughness: 0.78, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; group.add(m);
    return { group, blades: null };
}
