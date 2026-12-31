/**
 * The rink behind the school as it lies there: the ice with its lines, the boards and what is advertised on them, a net at each end, floodlights, stands, snow, a wood
 * and the blocks of the estate with their lights on. The measures are those of sim/hockey.js and hockeyMap.js; who plays and who watches is in hockeyPlay.js.
 *
 *   buildRink       (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   scoreBoard()    { group, show(mine, his) }: the two big boards behind the goals
 *   ORANGE, BLUE    the colours of the two sides
 * What stands within 260 of the ice is low: the camera hangs there. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { RINK } from '../../sim/hockey.js';
import { ball, block, canvasTexture, cushion, cyl, glows, inside, noise, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { BOARD, MASTS, SCORES, STAND } from './hockeyMap.js';

const F = groundLevel, TAU = Math.PI * 2, WHITE = 0xf3f7ff, OAK = 0x8a6440, STEEL = 0x8c98a8, DARK = 0x2a303a, BARK = 0x54423a, PINE = 0x24404a, CREAM = 0xf0e8d8;
export const ORANGE = 0xe8542f, BLUE = 0x2f7fd0;
const { a: A, b: B, corner: C, goal: G, deep: D } = RINK, css = hex => `#${hex.toString(16).padStart(6, '0')}`;

/** The outline of the rink, `out` outside it, from one end to the other on the side s of the middle: [x, z] … */
function side(s, out, n = 14) { const r = C + out, pts = [[-(A + out), s * (G + 5)]]; for (let i = 0; i <= n; i++) { const q = i / n * Math.PI / 2; pts.push([-(A - C) - Math.cos(q) * r, s * (B - C + Math.sin(q) * r)]); } for (let i = 0; i <= n; i++) { const q = i / n * Math.PI / 2; pts.push([A - C + Math.sin(q) * r, s * (B - C + Math.cos(q) * r)]); } pts.push([A + out, s * (G + 5)]); return pts; }

function iceOf(group) {
    const X = A + D + 16, Z = B + 14, map = canvasTexture(2048, Math.round(2048 * Z / X), (c, w, h) => {
        const r = stream(41), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * k, line = (color, wd, f) => { c.strokeStyle = color; c.lineWidth = wd * k; c.beginPath(); f(); c.stroke(); };
        c.fillStyle = '#a9c8e2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${i % 2 ? '246,251,255' : '150,186,216'},${r(0.03, 0.12)})`; c.beginPath(); c.ellipse(r(0, w), r(0, h), r(40, 240), r(14, 70), r(-0.2, 0.2), 0, TAU); c.fill(); }
        // The half circles nobody may park in, each in the colour of its goal, and striped so that one sees they are something else
        for (const s of [-1, 1]) { const hue = s > 0 ? '47,127,208' : '232,84,47'; c.save(); c.beginPath(); c.arc(U(s * A), T(0), RINK.crease * k, 0, TAU); c.clip(); c.fillStyle = `rgba(${hue},0.3)`; c.fillRect(0, 0, w, h); c.strokeStyle = `rgba(${hue},0.4)`; c.lineWidth = 7 * k; for (let i = -12; i < 12; i++) { c.beginPath(); c.moveTo(U(s * A) + (i * 22 - 130) * k, T(-130)); c.lineTo(U(s * A) + (i * 22 + 130) * k, T(130)); c.stroke(); } c.restore(); line(`rgba(${hue},0.95)`, 5, () => c.arc(U(s * A), T(0), RINK.crease * k, 0, TAU)); }
        line('rgba(205,52,46,0.85)', 8, () => { c.moveTo(U(0), T(-B)); c.lineTo(U(0), T(B)); }); for (const s of [-1, 1]) { line('rgba(47,111,192,0.75)', 9, () => { c.moveTo(U(s * 215), T(-B)); c.lineTo(U(s * 215), T(B)); }); line('rgba(205,52,46,0.8)', 5, () => { c.moveTo(U(s * A), T(-B)); c.lineTo(U(s * A), T(B)); }); }
        line('rgba(47,111,192,0.85)', 5, () => c.arc(U(0), T(0), 86 * k, 0, TAU)); const dot = (x, z, q, f) => { c.fillStyle = f; c.beginPath(); c.arc(U(x), T(z), q * k, 0, TAU); c.fill(); }; dot(0, 0, 9, '#2f6fc0'); for (const x of [-390, 390]) for (const z of [-185, 185]) { dot(x, z, 8, 'rgba(205,52,46,0.85)'); line('rgba(205,52,46,0.6)', 4, () => c.arc(U(x), T(z), 58 * k, 0, TAU)); }
        c.save(); c.translate(U(0), T(B * 0.62)); c.fillStyle = 'rgba(47,111,192,0.22)'; c.textAlign = 'center'; c.font = `800 ${64 * k}px Georgia, serif`; c.fillText('SKS  MRÓZ', 0, 0); c.restore();
        for (let i = 0; i < 420; i++) { const x = r(0, w), y = r(0, h), q = r(40, 230), t = r(0, TAU); c.strokeStyle = `rgba(255,255,255,${r(0.12, 0.42)})`; c.lineWidth = r(0.8, 1.8); c.beginPath(); c.arc(x, y, q, t, t + r(0.2, 0.9)); c.stroke(); } speckle(c, w, h, r, 2600, ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.25)'], 0.8, 2.6);
    });
    map.anisotropy = 16; const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([...side(1, 8), [A + D + 8, G + 5], [A + D + 8, -G - 5], ...side(-1, 8).reverse(), [-A - D - 8, -G - 5], [-A - D - 8, G + 5]].map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.32, metalness: 0 })), uv = m.geometry.attributes.uv, P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + X) / (2 * X), 1 - (P.getZ(i) + Z) / (2 * Z)); m.position.y = F; m.receiveShadow = true; group.add(m);
}

function boards(group, wood) {
    for (const s of [-1, 1]) {
        const band = (hex, from, to, h, y) => { const pts = [...side(s, from), ...side(s, to).reverse()].map(([x, z]) => new THREE.Vector2(x, -z)); if (THREE.ShapeUtils.area(pts) < 0) pts.reverse(); return put(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), hex, 0, y, 0); };
        wood.push(band(0xeef3fa, 0, BOARD.w, BOARD.h, 0), band(0xf0b832, -1.4, BOARD.w + 1, 6, 0), band(0xc83a34, -1.2, BOARD.w + 2, 4, BOARD.h));
    }
    // What is advertised round the rink of a school: painted by hand
    const ads = [['BAR MLECZNY', '#f7ecd0', '#2f5fa8'], ['LODY  cały rok', '#ffd9e4', '#b8305a'], ['TRZEPAK CUP', '#2f6b4a', '#f7ecd0'], ['ZOO  karma i siano', '#e8c25a', '#4a2c18'], ['KIOSK u Drifta', '#c8402f', '#fff3d8'], ['herbata 1 zł', '#dfe9f5', '#28406a']];
    ads.forEach(([text, back, ink], i) => { const map = canvasTexture(512, 96, (c, w, h) => { c.fillStyle = back; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 54px Georgia, serif'; c.fillText(text, w / 2, h / 2 + 3, w - 50); }), z = i < 3 ? 1 : -1; group.add(sheet(150, 17, surface(map, 0.8), (i % 3 - 1) * 270, 15.5, z * (B - 1.6), { rx: 0, ry: z > 0 ? Math.PI : 0 })); });
}

function goals(group, wood) {
    const net = canvasTexture(256, 256, (c, q) => { c.clearRect(0, 0, q, q); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 6; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * q / 8, 0); c.lineTo(i * q / 8, q); c.moveTo(0, i * q / 8); c.lineTo(q, i * q / 8); c.stroke(); } }), mesh = new THREE.MeshStandardMaterial({ map: net, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1 }), H = 44;
    for (const s of [-1, 1]) {
        const hue = s > 0 ? BLUE : ORANGE, x = s * A; for (const q of [-1, 1]) { wood.push(put(cyl(5, 5, H, 18), hue, x, H / 2, q * (G + 5)), put(tube([[x, H, q * (G + 5)], [x + s * D * 0.6, H * 0.92, q * (G + 4)], [x + s * D, H * 0.5, q * (G + 2)], [x + s * D, 2, q * (G + 2)]], 2.4, 18, 8), CREAM, 0, 0, 0)); group.add(sheet(D, H * 0.8, mesh, x + s * D / 2, H * 0.4, q * (G + 3), { rx: 0 })); }
        wood.push(put(cyl(5, 5, 2 * G + 20, 18), hue, x, H, 0, { rx: Math.PI / 2 }), put(cyl(2.4, 2.4, 2 * G + 4, 10), CREAM, x + s * D, H * 0.5, 0, { rx: Math.PI / 2 })); group.add(sheet(2 * G, H * 0.5, mesh, x + s * D, H * 0.25, 0, { rx: 0, ry: Math.PI / 2 }), sheet(D, 2 * G, mesh, x + s * D / 2, H * 0.82, 0));
        wood.push(put(block(BOARD.w, BOARD.h, 2 * G + 20), 0xeef3fa, x + s * (D + BOARD.w / 2 + 2), BOARD.h / 2, 0));
    }
}

const bank = (x, z) => { const d = Math.max(Math.abs(x) - A - D - 26, Math.abs(z) - B - 22, 0); return d <= 0 ? -3 : Math.min(1, d / 40) * 9 + Math.min(1, Math.max(0, d - 260) / 300) * 46 * noise(x / 210 + 4, z / 210); };
function land(group, matt, white, lights) {
    const n = 90, far = u => 3600 * Math.sign(u) * Math.abs(u) ** 1.7, P = [], K = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = far(i / n * 2 - 1), z = far(j / n * 2 - 1), q = 0.86 + 0.12 * noise(x / 120 + 7, z / 120); P.push(x, F + bank(x, z) - 1, z); K.push(q * 0.9, q * 0.95, q * 1.02); if (i < n && j < n) { const e = j * (n + 1) + i; I.push(e, e + n + 1, e + 1, e + 1, e + n + 1, e + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); const snow = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, emissive: 0x0c1226 })); snow.receiveShadow = true; group.add(snow);
    const r = stream(77); for (let i = 0; i < 74; i++) { const a = i / 74 * TAU + r(-0.04, 0.04), k = r(1.0, 1.7), x = Math.sin(a) * 1240 * k, z = Math.cos(a) * 1000 * k, s = r(0.8, 1.7), y = bank(x, z); if (Math.abs(z) < 260 && Math.abs(x) < 1500) continue; for (let j = 0; j < 4; j++) { matt.push(put(new THREE.ConeGeometry((54 - j * 11) * s, 72 * s, 9), PINE, x, y + (52 + j * 42) * s, z, { ry: j + i })); white.push(put(new THREE.ConeGeometry((45 - j * 10) * s, 40 * s, 9), WHITE, x, y + (72 + j * 42) * s, z, { ry: j + i + 0.3 })); } matt.push(put(cyl(7 * s, 9 * s, 50 * s, 8), BARK, x, y + 16 * s, z)); }
    // The estate: long blocks, half their windows lit, and somebody has a Christmas tree on the balcony
    [[-1500, 240, 1.35, 560, 380], [-1520, -420, 1.8, 520, 300], [1560, 60, -1.6, 620, 420], [1420, -760, -1, 420, 260], [-420, 1330, Math.PI - 0.1, 640, 330], [560, 1390, Math.PI + 0.12, 560, 420], [200, -1380, 0.06, 760, 300]].forEach(([x, z, ry, w, h], i) => {
        const t = inside(matt, x, 0, z, { ry }), v = inside(white, x, 0, z, { ry }), l = inside(lights, x, 0, z, { ry }); t(block(w, h, 130), [0x6b7690, 0x7a6f80, 0x5f7488][i % 3], 0, h / 2, 0); v(cushion(w + 8, 12, 138, 5), WHITE, 0, h + 3, 0); for (let q = -1; q <= 1; q++) t(block(24, h, 8), [0xa8604a, 0x5a8a7a, 0x9a8a50][i % 3], q * w * 0.32, h / 2, 64);
        for (let y = 34; y < h - 20; y += 44) for (let u = -w / 2 + 30; u < w / 2 - 16; u += 44) { const on = r() < 0.5; (on ? l : t)(new THREE.BoxGeometry(20, 24, 3), on ? [0xffd58a, 0xffe7b8, 0xffc070, 0xbfd8ff][Math.floor(r(0, 3.99))] : 0x2c3650, u, y, 66.5); if (r() < 0.05) for (const [dx, dy, hue] of [[-8, -9, 0xff5a4a], [0, -4, 0x6ad080], [8, -9, 0xffd23a]]) l(ball(3, 8), hue, u + dx, y + dy, 71); }
    });
}
function things(group, wood, white, lights) {
    MASTS.forEach(([x, z]) => { const y = 330, s = Math.sign(z), t = inside(wood, x, 0, z), l = inside(lights, x, 0, z); t(cyl(5, 9, y, 14), STEEL, 0, y / 2, 0); t(block(120, 50, 12), DARK, 0, y, 0, { rx: s * 0.5 }); for (const u of [-42, -14, 14, 42]) for (const v of [-12, 12]) l(cyl(10, 10, 4, 18), 0xfffbe8, u, y + v, -s * 9 + v * 0.5, { rx: Math.PI / 2 + s * 0.5 }); });
    for (const s of [-1, 1]) for (const row of [0, 1]) { const z = s * (STAND.z + row * STAND.row), w = STAND.gap * (STAND.n + 0.6), y = 10 + row * 15; wood.push(put(cushion(w, 5, 26, 1.6), OAK, 0, y, z)); for (const q of [-0.46, -0.15, 0.15, 0.46]) wood.push(put(block(8, y, 20), DARK, q * w, y / 2, z)); }
    // Bulbs from mast to mast, a shovel in the snow, a pile of schoolbags for the goalposts nobody needs any more, a sledge
    const hues = [0xff6a50, 0xffd060, 0x6ad0a0, 0x6aa8ff]; for (const s of [-1, 1]) { const pts = Array.from({ length: 21 }, (_, i) => { const k = i / 20; return [-520 + 1040 * k, 300 - 90 * Math.sin(k * Math.PI), s * (B + 210)]; }); wood.push(put(tube(pts, 1, 50, 5), DARK, 0, 0, 0)); pts.forEach(([x, y, z], i) => { if (i && i < 20) lights.push(put(ball(6, 12), hues[i % 4], x, y - 7, z)); }); }
    let t = inside(wood, -470, 8, -B - 70, { ry: 0.4 }); [[0, 0x3a78b8], [26, 0xc8402f], [13, 0x6a9a4a]].forEach(([x, hue], i) => { t(cushion(24, 28, 14, 5), hue, x, 14 + (i === 2 ? 24 : 0), 0, { rz: i * 0.1 - 0.1 }); t(cushion(17, 11, 4, 2), 0xf0b832, x, 9 + (i === 2 ? 24 : 0), 8); }); t = inside(wood, 470, 8, -B - 74, { ry: -0.3 }); t(cyl(1.7, 1.7, 80, 8), OAK, 0, 38, 0, { rz: 0.2 }); t(cushion(30, 26, 3, 1.4), 0x3a78b8, 8, 4, 0, { rz: 0.2 }); t = inside(wood, 440, 9, B + 74, { ry: 0.5 }); for (const s of [-1, 1]) t(tube([[-40, 2, s * 12], [30, 2, s * 12], [44, 8, s * 12], [42, 18, s * 12]], 2, 16, 6), STEEL, 0, 0, 0); for (const z of [-9, -3, 3, 9]) t(cushion(66, 3, 5, 1), OAK, -4, 13, z);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) white.push(put(ball(34, 14), WHITE, s * (A + D + 62) + (i % 2) * s * 14, 2, (i - 4) * 62, { sy: 0.45 })); // what the shovel has thrown out
}

export function buildRink() {
    const group = new THREE.Group(), matt = [], white = [], wood = [], lights = []; iceOf(group); boards(group, wood); goals(group, wood); land(group, matt, white, lights); things(group, wood, white, lights);
    for (const [parts, look] of [[matt, { roughness: 0.92 }], [white, { roughness: 0.96, emissive: 0x0e1430 }], [wood, { roughness: 0.6 }]]) { const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, metalness: 0.02, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    group.add(new THREE.Mesh(bake(lights), new THREE.MeshBasicMaterial({ vertexColors: true }))); group.add(glows([...MASTS.map(([x, z]) => ({ at: [x * 0.7, 1.2, Math.sign(z) * 150], w: 620, h: 460, color: 0xeaf2ff, k: 0.13, rx: -Math.PI / 2 })), ...[-1, 1].map(s => ({ at: [s * (A + 10), 1.4, 0], w: 330, h: 330, color: s > 0 ? BLUE : ORANGE, k: 0.16, rx: -Math.PI / 2 }))]));
    group.traverse(o => { if (o.isMesh) o.userData.noHit = true; }); return { group, blades: null };
}

export function scoreBoard() {
    const group = new THREE.Group(), canvas = Object.assign(document.createElement('canvas'), { width: 768, height: 320 }), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; const face = new THREE.MeshBasicMaterial({ map }), frame = [];
    for (const x of SCORES) { const s = Math.sign(x); group.add(sheet(300, 125, face, x - s * 9, 170, 0, { rx: 0, ry: -s * Math.PI / 2 })); frame.push(put(block(14, 141, 318), DARK, x, 170, 0), put(cushion(20, 9, 324, 3), WHITE, x, 244, 0), ...[-110, 110].map(z => put(cyl(6, 7, 110, 12), STEEL, x, 52, z))); }
    const m = new THREE.Mesh(bake(frame), kitMaterial({ flatShading: false, roughness: 0.6 })); m.userData.noHit = true; m.castShadow = true; group.add(m);
    return { group, show(mine, his) { const c = canvas.getContext('2d'); c.fillStyle = '#0c1222'; c.fillRect(0, 0, 768, 320); c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [x, name, n, hue] of [[200, 'PUFEK · ISKRA', mine, '#ff8a5a'], [568, 'MROZEK · SZRON', his, '#6ab8ff']]) { c.fillStyle = hue; c.font = '700 40px system-ui, sans-serif'; c.fillText(name, x, 52); c.fillStyle = '#ffe9a8'; c.font = '800 210px system-ui, sans-serif'; c.fillText(String(n), x, 200); } c.fillStyle = '#ffe9a8'; c.font = '800 130px system-ui, sans-serif'; c.fillText(':', 384, 185); c.strokeStyle = css(0x3a4a70); c.lineWidth = 8; c.strokeRect(6, 6, 756, 308); map.needsUpdate = true; } };
}
/** Where the audience stands: [x, z, yaw]. */
export const seats = () => [-1, 1].flatMap(s => Array.from({ length: STAND.n }, (_, i) => { const row = i % 2; return [(i - (STAND.n - 1) / 2) * STAND.gap, 13 + row * 15, s * (STAND.z + row * STAND.row), s > 0 ? Math.PI : 0]; }));
