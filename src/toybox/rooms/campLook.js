/**
 * The scout camp as it stands before anything moves: pines all round, the lake with its jetty and the pump, the watchtower, the flagpole and the
 * gate, a washing line, a table, the empty stone circle. The meadow itself, the tents and whatever burns are in campPlay.js; the measures in campMap.js.
 *
 *   buildCamp   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, canvasTexture, cushion, cyl, groundShade, inside, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { LAND, PUMP, RING, TOWER } from './campMap.js';

const F = groundLevel, TAU = Math.PI * 2, WOOD = 0x8f6a45, DARK = 0x6a4a32, PALE = 0xc09a68, STONE = [0x8c8b90, 0x77777e, 0xa09c98], RED = 0xd23f30, WHITE = 0xf6efe0, STEEL = 0xaab4bc, BLUE = 0x3f78b0, PINE = [0x2f5a3c, 0x386a44, 0x28503a, 0x427548];
const FAR = 3400, BANK = 606, WATER = -7;

function ground(group) {
    const map = canvasTexture(512, 512, (c, w, h) => { const r = stream(3); c.fillStyle = '#9c8f45'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 9000, ['rgba(90,90,40,0.3)', 'rgba(200,184,100,0.3)', 'rgba(140,134,64,0.45)'], 0.7, 2.6); for (let i = 0; i < 1500; i++) { c.strokeStyle = ['rgba(96,96,44,0.45)', 'rgba(190,176,96,0.45)'][i % 2]; c.lineWidth = 1.4; const x = r(0, w), y = r(0, h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + r(-4, 4), y - r(5, 12)); c.stroke(); } }, [1, 1]), mat = surface(map, 1);
    const add = (x0, z0, x1, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv, m = new THREE.Mesh(g, mat); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 260, uv.getY(i) * (z1 - z0) / 260); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, F, (z0 + z1) / 2); m.receiveShadow = true; group.add(m); };
    add(-FAR, 556, BANK, FAR); add(-FAR, -FAR, BANK, -556); add(-FAR, -556, -604, 556);
    // The shore goes down into the lake; over there it comes up again
    const sand = canvasTexture(256, 256, (c, w, h) => { const r = stream(8); c.fillStyle = '#c9b184'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 3600, ['rgba(120,96,60,0.25)', 'rgba(255,244,214,0.4)', 'rgba(90,70,46,0.16)'], 0.5, 1.8); }, [30, 1]), slope = new THREE.Mesh(new THREE.PlaneGeometry(FAR * 2, 180), surface(sand, 1)); slope.rotation.set(-Math.PI / 2, 0, Math.PI / 2); slope.position.set(BANK + 86, F - 21, 0); const P = slope.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getY(i) > 0 ? 21 : -21); slope.geometry.computeVertexNormals(); slope.receiveShadow = true; group.add(slope);
}
function lake(group) {
    const wave = canvasTexture(512, 512, (c, w, h) => { const r = stream(21), g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#4d6f96'); g.addColorStop(0.5, '#5f7fa4'); g.addColorStop(1, '#4d6f96'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 520; i++) { const x = r(0, w), y = r(0, h), l = r(14, 60); c.strokeStyle = ['rgba(255,196,150,0.32)', 'rgba(30,52,86,0.35)', 'rgba(190,214,240,0.25)'][i % 3]; c.lineWidth = r(0.8, 2.2); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y + r(-3, 3), x + l, y); c.stroke(); } }, [16, 26]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FAR, FAR * 2), new THREE.MeshStandardMaterial({ map: wave, roughness: 0.18, metalness: 0.15, emissive: 0x1c2c44, transparent: true, opacity: 0.9 })); m.rotation.x = -Math.PI / 2; m.position.set(BANK + 6 + FAR / 2, F + WATER, 0); group.add(m);
}
function tower(matt) {
    const t = inside(matt, TOWER.x, 0, TOWER.z), top = TOWER.top, s = 33, q = 25;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { t(tube([[a * s, 0, b * s], [a * q, top - 6, b * q]], 4.4, 8, 9), DARK); t(cyl(3, 3, 78, 9), WOOD, a * 40, top + 39, b * 40); }
    for (const [y, w] of [[36, 31], [86, 29], [134, 27]]) for (const k of [0, 1, 2, 3]) t(cyl(2.6, 2.6, w * 2 + 6, 8), WOOD, Math.sin(k * TAU / 4) * w, y, Math.cos(k * TAU / 4) * w, { rz: Math.PI / 2, ry: k * TAU / 4, order: 'YXZ' });
    for (const k of [0, 1, 2, 3]) { const a = k * TAU / 4, w = 30, x = Math.sin(a) * w, z = Math.cos(a) * w, u = Math.cos(a) * 27, v = -Math.sin(a) * 27; t(tube([[x - u, 36, z - v], [x + u, 86, z + v]], 1.9, 6, 7), WOOD); t(tube([[x + u, 86, z + v], [x - u, 134, z - v]], 1.9, 6, 7), WOOD); }
    for (let i = 0; i < 8; i++) t(cushion(11.4, 6, 94, 1.6), i % 2 ? PALE : 0xb08a5c, -42 + i * 12, top - 3, 0); // planks
    for (const k of [0, 1, 2, 3]) for (const y of [14, 27]) t(cyl(2, 2, 82, 8), PALE, Math.sin(k * TAU / 4) * 41, top + y, Math.cos(k * TAU / 4) * 41, { rz: Math.PI / 2, ry: k * TAU / 4, order: 'YXZ' });
    for (const k of [0, 1, 2, 3]) t(profile([[-58, 0], [58, 0], [0, 48]], 3, 1), k % 2 ? 0x6f8a4e : 0x7c9858, Math.sin(k * TAU / 4) * 29, top + 76, Math.cos(k * TAU / 4) * 29, { ry: k * TAU / 4, rx: -0.93, order: 'YXZ' }); t(cyl(1.6, 1.6, 40, 8), PALE, 0, top + 124, 0); t(profile([[0, 0], [30, 8], [0, 16]], 1.4), RED, 0, top + 126, 0);
    for (const x of [-10, 10]) t(cyl(2, 2, top + 16, 8), PALE, x, top / 2 + 4, 41, { rx: -0.03 }); for (let y = 12; y < top; y += 13) t(cyl(1.4, 1.4, 20, 7), PALE, 0, y, 41 + 2 - y * 0.02, { rz: Math.PI / 2 }); // the ladder, up which he will go
    for (const a of [-1, 1]) for (const b of [-1, 1]) t(ball(9, 10), STONE[(a + b + 2) / 2 % 3], a * s, 2, b * s, { sy: 0.6 });
}
function jetty(matt, wet) {
    const t = inside(matt, 0, 0, PUMP.z), r = stream(5); for (let i = 0; i < 17; i++) t(cushion(13.4, 5, 84 + r(-4, 4), 1.4), [WOOD, 0xa0784e, 0x83603e][i % 3], 602 + i * 15, 5, 0, { ry: r(-0.02, 0.02) }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) t(cyl(5, 5, 78, 12), DARK, 612 + i * 56, -12, s * 45); for (const s of [-1, 1]) t(cushion(250, 6, 7, 2), DARK, 726, 0, s * 34);
    // The pump at its landward end: cast iron, a long handle, and a board that says what it is
    const u = inside(matt, 606, 0, PUMP.z - 62); u(cyl(17, 19, 7, 22), STONE[1], 0, 3); u(cyl(8, 9.5, 52, 18), BLUE, 0, 32); u(cyl(11, 11, 7, 18), 0x2f5e8c, 0, 58); u(ball(9, 16), BLUE, 0, 64, 0, { sy: 0.8 }); u(tube([[-6, 46, 0], [-20, 47, 0], [-25, 38, 0]], 3.8, 10, 10), BLUE); u(tube([[4, 66, 0], [22, 74, 0], [36, 58, 0], [42, 34, 0]], 2.4, 14, 8), STEEL); u(ball(4, 10), RED, 42, 33, 0); u(cyl(14, 11, 16, 18), 0x9a6b44, -26, 9, 0); for (const y of [5, 13]) u(new THREE.TorusGeometry(12.6 + y * 0.12, 1.1, 6, 22), STEEL, -26, y, 0, { rx: Math.PI / 2 });
    const b = inside(matt, 604, 0, PUMP.z + 66, { ry: -Math.PI / 2 }); for (const s of [-1, 1]) b(cyl(2.4, 2.4, 54, 8), DARK, s * 24, 26); b(cushion(66, 28, 4, 2), PALE, 0, 46, 0); // (its drop is painted on below)
    wet.push({ x: 601.4, y: 46, z: PUMP.z + 66 });
    // A canoe, the wrong way up
    const c = inside(matt, 566, 0, 250, { ry: 0.5 }); for (const s of [-1, 1]) c(cushion(12, 14, 50, 4), DARK, 0, 6, s * 52); c(ball(23, 22), RED, 0, 18, 0, { sz: 4.2, sy: 0.72 }); c(cushion(2.4, 4, 176, 1), WHITE, 0, 34, 0);
}
/** What a camp has standing about, close to the woods so that nobody drives into it. */
function things(group, matt) {
    let t = inside(matt, RING.x, 0, RING.z); for (let k = 0; k < 13; k++) { const a = k / 13 * TAU; t(ball(9.6, 12), STONE[k % 3], Math.sin(a) * 34, 4, Math.cos(a) * 34, { sy: 0.78, ry: a * 3 }); } t(cyl(27, 28, 1.6, 26), 0x5a4a3c, 0, 0.6); // the circle, swept and empty
    for (const [a, l] of [[0.95, 70], [2.2, 70], [4.1, 70], [5.35, 70]]) { const x = Math.sin(a) * 57, z = Math.cos(a) * 57; t(cyl(6, 6, l * 0.62, 12), DARK, x, 5, z, { rz: Math.PI / 2, ry: a, order: 'YXZ' }); }
    t = inside(matt, -70, 0, 590); t(cyl(3, 4.4, 260, 12), WHITE, 0, 130); t(ball(6, 12), 0xe8b83a, 0, 262); t(cushion(70, 22, 2, 1), WHITE, 37, 240); t(cushion(70, 22, 2, 1), RED, 37, 218); for (let k = 0; k < 9; k++) t(ball(8, 9), 0xf2ece0, Math.sin(k * 0.7) * 24, 2, Math.cos(k * 0.7) * 24, { sy: 0.7 });
    t = inside(matt, 300, 0, 600); for (const s of [-1, 1]) t(cyl(3, 3, 96, 9), DARK, s * 110, 46); t(tube([[-110, 90, 0], [0, 80, 0], [110, 90, 0]], 0.8, 16, 5), WHITE); for (let k = 0; k < 6; k++) { const x = -84 + k * 34; t(cushion(k % 2 ? 9 : 24, k % 2 ? 22 : 26, 2, 1), [0xe8c14a, WHITE, 0x5f9ac0, RED, 0x8aa860, WHITE][k], x, 67 + Math.abs(k - 2.5) * 1.4, 0); } // the washing
    t = inside(matt, -330, 0, 600); t(cushion(130, 6, 52, 2), PALE, 0, 40); for (const s of [-1, 1]) { t(cushion(130, 5, 20, 2), WOOD, 0, 22, s * 48); for (const x of [-48, 48]) t(cyl(3, 3, 46, 8), DARK, x, 20, s * 22, { rx: s * 0.4 }); } t(cyl(15, 14, 18, 20), STEEL, -20, 52, 0); t(cyl(15.6, 15.6, 2, 20), 0x8c969e, -20, 62, 0); for (const x of [10, 26, 42]) t(cyl(5, 4, 9, 12), [RED, BLUE, 0xe8c14a][(x / 16 | 0) % 3], x, 47, 6);
    // The gate they came in by
    t = inside(matt, 0, 0, -640); for (const s of [-1, 1]) { t(cyl(8, 10, 190, 12), DARK, s * 96, 92); t(cyl(4, 4, 74, 8), WOOD, s * 74, 158, 0, { rz: s * 0.8 }); } t(cyl(7, 7, 250, 12), DARK, 0, 184, 0, { rz: Math.PI / 2 }); t(cushion(150, 38, 6, 3), PALE, 0, 156, 0);
    const sign = canvasTexture(512, 128, (c, w, h) => { c.fillStyle = '#c69f6c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(110,74,40,0.4)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(0, i * 10 + 4); c.bezierCurveTo(w * 0.3, i * 10 - 3, w * 0.7, i * 10 + 10, w, i * 10 + 2); c.stroke(); } c.fillStyle = '#4e2f1a'; c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CZUWAJ!', w / 2, h / 2 + 3); }), face = surface(sign, 0.85); group.add(sheet(140, 34, face, 0, 156, -636.6, { rx: 0 }), sheet(140, 34, face, 0, 156, -643.4, { rx: 0, ry: Math.PI }));
}
function pines(group) {
    const r = stream(44), kinds = [0, 1, 2].map(k => bake([{ geo: new THREE.CylinderGeometry(0.035, 0.055, 0.3, 7), color: 0x5a4030, t: { y: 0.12 } }, ...Array.from({ length: 5 }, (_, i) => ({ geo: new THREE.ConeGeometry(0.25 - i * 0.041, 0.31 - i * 0.02, 9 + k, 1), color: PINE[(i + k) % 4], t: { y: 0.3 + i * 0.155, ry: i * 1.3 + k, rx: Math.sin(i * 3 + k) * 0.05 } }))])), at = [];
    const free = (x, z) => (x > BANK - 30 ? (x > 2300) : Math.abs(x) > LAND.x + 40 || Math.abs(z) > LAND.z + 110) && !(Math.abs(x) < 150 && z < 0 && z > -1500);
    for (let k = 0; k < 5000 && at.length < 430; k++) { const x = k % 6 ? r(-1700, 640) : r(2350, 3100), z = r(-1900, 1900); if (free(x, z) && (at.length < 200 ? Math.max(Math.abs(x), Math.abs(z)) < 1000 : true)) at.push([x, z, r(230, 430)]); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    kinds.forEach((g, k) => { const list = at.filter((_, i) => i % 3 === k), mesh = new THREE.InstancedMesh(g, kitMaterial({ flatShading: true, roughness: 0.95, metalness: 0 }), list.length); list.forEach(([x, z, h], i) => mesh.setMatrixAt(i, m.compose(p.set(x, F - 4, z), q.setFromAxisAngle(up, x), s.set(h * 0.95, h, h * 0.95)))); mesh.castShadow = true; mesh.userData.noHit = true; mesh.frustumCulled = false; group.add(mesh); });
}
export function buildCamp() {
    const group = new THREE.Group(), matt = [], drops = []; ground(group); lake(group); tower(matt); jetty(matt, drops); things(group, matt); pines(group);
    const m = new THREE.Mesh(groundShade(bake(matt), 34, 0.76), kitMaterial({ flatShading: false, metalness: 0, roughness: 0.86, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; group.add(m);
    const drop = surface(canvasTexture(256, 112, (c, w, h) => { c.fillStyle = '#c69f6c'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f7fd0'; c.beginPath(); c.moveTo(64, 14); c.bezierCurveTo(70, 34, 94, 52, 94, 70); c.arc(64, 70, 30, 0, Math.PI); c.bezierCurveTo(34, 52, 58, 34, 64, 14); c.fill(); c.fillStyle = '#4e2f1a'; c.font = 'bold 52px sans-serif'; c.textBaseline = 'middle'; c.fillText('WODA', 108, 60); }), 0.85); for (const o of drops) group.add(sheet(62, 25, drop, o.x, o.y, o.z, { rx: 0, ry: -Math.PI / 2 }));
    return { group, blades: null };
}
