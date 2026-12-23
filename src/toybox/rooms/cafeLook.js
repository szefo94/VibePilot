/**
 * The brick restaurant as it stands before anything moves: orange brick, arched windows, the counter, tables, booths, lamps, and
 * the mess of a working day. What moves (the espresso machine, cups, sugar, ants) is in cafeModels.js and cafeRobotModel.js; the
 * solids and the measures all of them follow are in cafeMap.js.
 *
 *   buildCafe   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial } from '../../core/meshkit.js';
import { ball, block, canvasTexture, contactShadows, cushion, cyl, glows, groundShade, inside, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { BACKBAR, BOOTH, BOOTHS, CARTON, CASTLE, CHAIR, CHAIRS, COUNTER, HALL, LAMP, LAMPS, LANES, STOOL, STOOLS, TABLES } from './cafeMap.js';

const TAU = Math.PI * 2, OAK = 0x7a4526, WALNUT = 0x55301b, HONEY = 0xb0743c, BRASS = 0xd9a94a, COPPER = 0xc06a3a, IRON = 0x2a2c30, STEEL = 0xb9c0c6, LEATHER = 0x7c3520, HIDE = 0x92452a, CREAM = 0xf4ead4, WHITE = 0xf8f5ee, GREEN = 0x4c8a48, BOTTLE = 0x2f5a40, RED = 0xb9382c;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const WINDOWS = [-790, -290, 230], WIN = { w: 264, y0: 236, rise: 326, deep: 46 }; // the arch adds w / 2 on top; the glass stands `deep` back in the wall

// --- Surfaces -------------------------------------------------------------------------------------------------------------------
function brick(rnd) {
    return canvasTexture(1024, 1024, (c, w, h) => { // sixteen bricks by forty-odd courses, no two alike, white joints rubbed off here and there
        c.fillStyle = '#c9b49a'; c.fillRect(0, 0, w, h); const rows = 32, high = h / rows, long = w / 8;
        for (let j = 0; j < rows; j++) for (let i = -1; i < 9; i++) {
            const odd = j % 2, x = (i + odd * 0.5) * long, k = (i + 8) % 8, seed = Math.abs(Math.sin(j * 91.7 + k * 37.3) * 999) % 1, dark = seed > 0.86;
            c.fillStyle = `hsl(${dark ? 14 : 17 + seed * 9}, ${dark ? 26 : 47 + seed * 13}%, ${dark ? 28 : 40 + seed * 11}%)`; c.fillRect(x + 3, j * high + 3, long - 6, high - 6);
            c.fillStyle = 'rgba(255,205,160,0.16)'; c.fillRect(x + 3, j * high + 3, long - 6, 3); c.fillStyle = 'rgba(40,10,0,0.22)'; c.fillRect(x + 3, (j + 1) * high - 6, long - 6, 3);
        }
        speckle(c, w, h, rnd, 9000, ['rgba(40,14,4,0.16)', 'rgba(255,220,180,0.1)', 'rgba(120,40,14,0.14)'], 0.7, 2.6);
    }, [1, 1]);
}
function floors(group, rnd) {
    const boards = canvasTexture(1024, 1024, (c, w, h) => {
        const row = h / 12; for (let j = 0; j < 12; j++) { let x = -rnd(0, 300); while (x < w) { const long = rnd(240, 460); c.fillStyle = `hsl(${rnd(20, 27)}, ${rnd(36, 48)}%, ${rnd(20, 29)}%)`; c.fillRect(x, j * row, long, row); c.save(); c.beginPath(); c.rect(x, j * row, long, row); c.clip(); c.strokeStyle = 'rgba(20,8,2,0.3)'; c.lineWidth = 1.4; for (let k = 0; k < 5; k++) { const y = j * row + rnd(4, row - 4); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + long * 0.3, y + rnd(-9, 9), x + long * 0.7, y + rnd(-9, 9), x + long, y + rnd(-4, 4)); c.stroke(); } c.restore(); c.fillStyle = 'rgba(8,3,0,0.75)'; c.fillRect(x, j * row, 2.5, row); x += long; } c.fillStyle = 'rgba(8,3,0,0.75)'; c.fillRect(0, j * row, w, 2.5); }
        speckle(c, w, h, rnd, 2600, ['rgba(255,210,150,0.07)', 'rgba(0,0,0,0.12)'], 0.7, 2.4);
    }, [3.4, 3.5]);
    group.add(sheet(2 * HALL.x, 2 * HALL.z, new THREE.MeshStandardMaterial({ map: boards, roughness: 0.42, metalness: 0.05 }), 0, 0, 0));
    // A tartan runner from the counter to the door: the aisle that stays free
    const tartan = canvasTexture(512, 1024, (c, w, h) => {
        c.fillStyle = '#7d1f1c'; c.fillRect(0, 0, w, h); const bands = [[0, 26, 'rgba(18,46,34,0.75)'], [40, 5, 'rgba(240,200,90,0.8)'], [60, 26, 'rgba(18,46,34,0.75)'], [100, 3, 'rgba(250,240,220,0.6)']];
        for (let q = 0; q < w; q += 128) for (const [o, t, style] of bands) { c.fillStyle = style; c.fillRect(q + o, 0, t, h); } for (let q = 0; q < h; q += 128) for (const [o, t, style] of bands) { c.fillStyle = style; c.fillRect(0, q + o, w, t); }
        c.strokeStyle = 'rgba(0,0,0,0.1)'; c.lineWidth = 1; for (let y = 0; y < h; y += 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.strokeStyle = '#1c3a2c'; c.lineWidth = 22; c.strokeRect(11, 0, w - 22, h);
    }, [1, 3]);
    group.add(sheet(400, 1500, surface(tartan, 1), 20, 1, -200));
    // Spilt coffee, rings of cups, footprints of a busy day
    const spill = canvasTexture(512, 512, (c, w, h) => {
        c.clearRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = rnd(90, 420), y = rnd(90, 420), r = rnd(12, 52); c.fillStyle = `rgba(52,24,8,${rnd(0.35, 0.7)})`; c.beginPath(); for (let a = 0; a <= 26; a++) { const e = a / 26 * TAU, q = r * (1 + 0.18 * Math.sin(e * 3 + i) + 0.1 * Math.sin(e * 7)); c.lineTo(x + Math.cos(e) * q, y + Math.sin(e) * q); } c.fill(); }
        for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(52,24,8,0.55)'; c.beginPath(); c.arc(rnd(30, 480), rnd(30, 480), rnd(1, 6), 0, TAU); c.fill(); }
    });
    for (const [x, z, s, turn] of [[60, 510, 230, 0], [-160, 400, 150, 2], [440, 400, 170, 4], [-480, 60, 130, 1]]) { const m = sheet(s, s, new THREE.MeshStandardMaterial({ map: spill, transparent: true, roughness: 0.18, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), x, 1.6, z); m.rotation.z = turn; group.add(m); }
}
function chalkboard(rnd, title, lines) {
    return canvasTexture(768, 512, (c, w, h) => {
        c.fillStyle = '#20241f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,0.018)'; c.beginPath(); c.ellipse(rnd(0, w), rnd(0, h), rnd(40, 160), rnd(10, 40), rnd(0, 3), 0, TAU); c.fill(); }
        c.fillStyle = c.strokeStyle = '#f2ecdc'; c.textAlign = 'center'; c.font = 'italic 700 66px Georgia, serif'; c.fillText(title, w / 2, 84); c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.24, 108); c.quadraticCurveTo(w / 2, 126, w * 0.76, 108); c.stroke();
        c.font = '36px Georgia, serif'; lines.forEach(([what, price], i) => { const y = 178 + i * 54; c.textAlign = 'left'; c.fillText(what, 60, y); c.textAlign = 'right'; c.fillText(price, w - 60, y); c.globalAlpha = 0.4; c.setLineDash([3, 9]); c.beginPath(); c.moveTo(70 + c.measureText(what).width, y - 6); c.lineTo(w - 74 - c.measureText(price).width, y - 6); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; });
        c.lineWidth = 4; c.beginPath(); c.arc(w / 2 - 10, h - 44, 20, 0, Math.PI); c.stroke(); c.beginPath(); c.arc(w / 2 + 16, h - 38, 8, -1.4, 1.4); c.stroke();
    });
}

// --- Walls, windows, ceiling ----------------------------------------------------------------------------------------------------------
/** The outline of a window, from its sill up, `more` wider than the glass on every side but the lowest. */
const outline = (path, more = 0, x = 0, y = 0) => { const a = WIN.w / 2 + more; path.moveTo(x - a, y); path.lineTo(x + a, y); path.lineTo(x + a, y + WIN.rise); path.absarc(x, y + WIN.rise, a, 0, Math.PI, false); path.lineTo(x - a, y); return path; };
/** The west wall with its windows: tall arches cut deep into the brick, thin black steel with a fan of panes on top, grey daylight. */
function windows(group, wood, metal, base, rnd) {
    const { x: X, z: Z, h: H } = HALL, F = sheet(1, 1, null, 0, 0, 0).position.y, a = WIN.w / 2, back = -X - WIN.deep, flat = (geo, w, h) => { const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h); return geo; };
    const add = (geo, look, x, y, z) => { const m = new THREE.Mesh(geo, look); m.position.set(x, F + y, z); m.rotation.y = Math.PI / 2; m.receiveShadow = true; group.add(m); };
    // The wall: x of the shape runs against z of the room
    const face = new THREE.Shape(); face.moveTo(-Z, 0); face.lineTo(Z, 0); face.lineTo(Z, H); face.lineTo(-Z, H); face.lineTo(-Z, 0); for (const z of WINDOWS) face.holes.push(outline(new THREE.Path(), 0, -z, WIN.y0));
    const map = base.clone(); map.repeat.set(Math.round(2 * Z / 512), H / 512); map.needsUpdate = true; add(flat(new THREE.ShapeGeometry(face, 32), 2 * Z, H), surface(map, 0.92), -X, 0, 0);
    // Outside: a pale morning, the houses across the street no more than a hint
    const street = canvasTexture(256, 448, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4f6f5'); g.addColorStop(0.6, '#e6eae9'); g.addColorStop(1, '#cfd3d0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 3; i++) { const x = i * 96 - 20, y = [170, 120, 200][i]; c.fillStyle = `hsl(${rnd(16, 26)}, 24%, ${rnd(72, 78)}%)`; c.fillRect(x, y, 92, h); c.fillStyle = 'hsl(20, 14%, 66%)'; c.fillRect(x - 3, y - 8, 98, 10); for (let k = 0; k < 6; k++) for (const q of [14, 54]) { c.fillStyle = 'hsl(200, 12%, 62%)'; c.fillRect(x + q, y + 22 + k * 58, 24, 36); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(x + q, y + 38 + k * 58, 24, 3); } }
        c.fillStyle = 'rgba(246,248,247,0.38)'; c.fillRect(0, 0, w, h);
    }), view = new THREE.MeshBasicMaterial({ map: street, fog: false }), pane = flat(new THREE.ShapeGeometry(outline(new THREE.Shape(), 2), 24), WIN.w + 4, WIN.rise + a);
    for (const z of WINDOWS) {
        add(pane, view, back, WIN.y0, z);
        // The depth of the wall round the glass, lit by the day: plaster at the sides and under the arch
        const w = inside(wood, back, WIN.y0, z, { ry: Math.PI / 2 }), LIT = 0xb9a08a, d = WIN.deep; for (const s of [-1, 1]) w(block(8, WIN.rise, d), LIT, s * (a + 3), WIN.rise / 2, d / 2 - 1); for (let i = 0; i < 20; i++) { const e = (i + 0.5) / 20 * Math.PI; w(block(23, 8, d), LIT, Math.cos(e) * (a + 3), WIN.rise + Math.sin(e) * (a + 3), d / 2 - 1, { rz: e - Math.PI / 2 }); }
        // Bricks on end round the arch, and the sill
        for (let i = -10; i <= 10; i++) { const e = i / 10 * Math.PI / 2; w(block(24, 50, 10), [0x9c4a2c, 0x87402a, 0xa85634][(i + 30) % 3], Math.sin(e) * (a + 31), WIN.rise + Math.cos(e) * (a + 31), d + 2, { rz: -e }); } w(cushion(WIN.w + 44, 14, d + 40, 4), WALNUT, 0, -8, d / 2 + 14);
        // Steel: a stout frame, four panes across, a heavier bar where the arch begins, and the fan
        const t = inside(metal, back + 5, WIN.y0, z, { ry: Math.PI / 2 }), BLACK = 0x1c1e21; for (const s of [-1, 1]) t(block(11, WIN.rise, 12), BLACK, s * (a - 4), WIN.rise / 2); t(new THREE.TorusGeometry(a - 4, 6, 6, 32, Math.PI), BLACK, 0, WIN.rise); for (const [y, h] of [[5, 11], [WIN.rise, 10]]) t(block(WIN.w - 6, h, 12), BLACK, 0, y);
        for (const x of [-a / 2, 0, a / 2]) t(block(x ? 4.5 : 7, WIN.rise, 7), BLACK, x, WIN.rise / 2); for (let i = 1; i < 5; i++) t(block(WIN.w - 8, 4.5, 7), BLACK, 0, i * WIN.rise / 5);
        t(new THREE.TorusGeometry(a * 0.5, 2.8, 6, 24, Math.PI), BLACK, 0, WIN.rise); for (const e of [0.25, 0.5, 0.75]) t(block(a * (e === 0.5 ? 0.98 : 0.5), 4.5, 7), BLACK, Math.cos(e * Math.PI) * a * (e === 0.5 ? 0.49 : 0.73), WIN.rise + Math.sin(e * Math.PI) * a * (e === 0.5 ? 0.49 : 0.73), 0, { rz: e * Math.PI });
        // On the sill: herbs in a clay pot, and something spikier in a white one
        for (const [x, clay, tall, leaves] of [[-74, 0xb8643e, 1, 26], [66, 0xe6ded0, 0.8, 18]]) { w(lathe([[0, 0], [14 * tall, 0], [20 * tall, 28 * tall], [23 * tall, 28 * tall], [23 * tall, 36 * tall], [0, 35 * tall]], 18), clay, x, 0, d + 4); for (let i = 0; i < leaves; i++) { const e = i * 2.4, q = i / leaves; w(cushion(tall < 1 ? 5 : 11, 3, 34 - 12 * q, 1.2, 0.8), i % 3 ? GREEN : 0x6aa858, x + Math.sin(e) * (15 - 9 * q), 36 * tall + 6 + q * 26, d + 4 + Math.cos(e) * (15 - 9 * q), { ry: e, rx: -0.35 - q, order: 'YXZ' }); } }
    }
    // Daylight on the boards: each window drawn out over the floor, bars and all
    const shine = canvasTexture(128, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.filter = 'blur(3px)'; c.fillStyle = '#fff'; const m = w / 2, r = m - 10, y = 10 + r; c.beginPath(); c.moveTo(m - r, h - 10); c.lineTo(m - r, y); c.arc(m, y, r, Math.PI, 0); c.lineTo(m + r, h - 10); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 5; for (const x of [m - r / 2, m, m + r / 2]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, h); c.stroke(); } for (let i = 0; i < 5; i++) { const q = y + i * (h - 10 - y) / 5; c.beginPath(); c.moveTo(0, q); c.lineTo(w, q); c.stroke(); } c.beginPath(); c.arc(m, y, r / 2, Math.PI, 0); c.stroke(); });
    const pos = [], uv = []; for (const z of WINDOWS) { const at = (s, y) => [-X + y * 1.15, F + 2, z + s * a - y * 0.32]; for (const [s, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { pos.push(...at(s, WIN.y0 + y * (WIN.rise + a))); uv.push((1 - s) / 2, y); } }
    const pool = new THREE.BufferGeometry(); pool.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pool.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const sunlit = new THREE.Mesh(pool, new THREE.MeshBasicMaterial({ map: shine, color: 0x3c444a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); sunlit.renderOrder = 1; group.add(sunlit);
}
function shell(group, wood, metal, matt, rnd) {
    const { x: X, z: Z, h: H } = HALL, base = brick(rnd), wall = (w, x, z, ry) => { const map = base.clone(); map.repeat.set(Math.round(w / 512), H / 512); map.needsUpdate = true; group.add(sheet(w, H, surface(map, 0.92), x, H / 2, z, { rx: 0, ry })); };
    wall(2 * X, 0, Z, Math.PI); wall(2 * X, 0, -Z, 0); wall(2 * Z, X, 0, -Math.PI / 2); windows(group, wood, metal, base, rnd);
    // Dark panelling to the height of a chair's back, and a brass-topped rail
    const dado = (x, z, w, side) => { const t = inside(wood, x, 0, z, { ry: side }); const n = Math.round(w / 90); t(block(w, 176, 6), WALNUT, 0, 88, 3); for (let i = 0; i < n; i++) t(cushion(w / n - 22, 112, 6, 3), OAK, (i - (n - 1) / 2) * w / n, 98, 7); t(cushion(w, 14, 16, 4), OAK, 0, 180, 6); t(cushion(w, 26, 12, 3), WALNUT, 0, 13, 6); };
    dado(-X, 0, 2 * Z, Math.PI / 2); dado(X, 0, 2 * Z, -Math.PI / 2); for (const s of [-1, 1]) dado(s * (X + 170) / 2, -Z, X - 170, 0);
    // Ceiling: planks between black beams, the duct with its bands, pipes
    const planks = canvasTexture(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = `hsl(24, ${rnd(28, 38)}%, ${rnd(15, 22)}%)`; c.fillRect(i * w / 8, 0, w / 8, h); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(i * w / 8, 0, 2, h); } speckle(c, w, h, rnd, 1200, ['rgba(255,200,150,0.05)', 'rgba(0,0,0,0.16)'], 1, 3); }, [4, 4]);
    group.add(sheet(2 * X, 2 * Z, new THREE.MeshStandardMaterial({ map: planks, roughness: 1, emissive: 0x1a0f08 }), 0, H, 0, { rx: Math.PI / 2 }));
    for (let z = -780; z <= 780; z += 260) matt.push(put(cushion(2 * X, 40, 38, 5), 0x3a2114, 0, H - 20, z)); for (const x of [-480, 240]) matt.push(put(cushion(28, 24, 2 * Z, 4), 0x3a2114, x, H - 50, 0));
    metal.push(put(cyl(35, 35, 2 * Z, 26), 0x8d949a, 640, H - 45, 0, { rx: Math.PI / 2 })); for (let z = -920; z <= 930; z += 141) metal.push(put(new THREE.TorusGeometry(36, 2.6, 6, 28), 0xaeb5ba, 640, H - 45, z)); for (const z of [-520, 0, 520]) { metal.push(put(block(46, 7, 26), 0x6a7076, 640, H - 82, z)); for (let i = 0; i < 4; i++) metal.push(put(block(42, 2, 3), IRON, 640, H - 86, z - 9 + i * 6)); }
    for (const [x, r, c] of [[740, 9, COPPER], [770, 6, 0x7a5a48], [788, 6, 0x9a3a2a]]) metal.push(put(cyl(r, r, 2 * Z, 12), c, x, H - 38, 0, { rx: Math.PI / 2 })); metal.push(put(tube([[740, H - 38, Z - 20], [740, H - 120, Z - 16], [740, 300, Z - 16], [740, 0, Z - 16]], 8, 30, 8), COPPER));
    // Holes in the skirting where the ants live: gnawed, dark, crumbs before them
    for (const [i, lane] of LANES.entries()) { const [x, z] = lane[0], ry = i === 0 ? Math.PI / 2 : i === 1 ? -Math.PI / 2 : Math.PI, t = inside(wood, i < 2 ? x : -20, 0, i < 2 ? z : COUNTER.z0 - 7, { ry }); t(cyl(33, 33, 8, 22), 0x0c0706, 0, 14, 4, { rx: Math.PI / 2 }); t(new THREE.TorusGeometry(33, 4.5, 6, 11), 0x9a6238, 0, 14, 7, { rz: 0.2 }); for (let k = 0; k < 14; k++) t(block(rnd(2, 6), rnd(1, 3), rnd(2, 5)), k % 3 ? HONEY : 0x8a5a30, rnd(-44, 44), 2, rnd(8, 44), { ry: rnd(0, 3) }); }
}

// --- Behind the counter ---------------------------------------------------------------------------------------------------------------
function counter(group, wood, shiny, metal, rnd) {
    const { x0, x1, z0, z1, h } = COUNTER, w = x1 - x0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    wood.push(put(block(w - 8, h - 24, z1 - z0 - 10), WALNUT, x, (h - 24) / 2, z), put(cushion(w + 26, 24, z1 - z0 + 24, 7), HONEY, x, h - 12, z), put(cushion(w + 6, 10, z1 - z0 + 8, 3), OAK, x, h - 30, z));
    const n = 11; for (let i = 0; i < n; i++) { const X = x0 + (i + 0.5) * w / n; wood.push(put(cushion(w / n - 20, 134, 8, 4), OAK, X, 128, z0 + 2), put(cushion(w / n - 42, 108, 7, 4), 0x8a5230, X, 128, z0 - 2), put(cushion(10, 186, 12, 3), 0x6a3c20, X - w / n / 2, 112, z0 + 1)); }
    wood.push(put(cushion(w, 40, 12, 3), 0x4a2815, x, 20, z0 + 1)); metal.push(put(cyl(5.5, 5.5, w - 20, 14), BRASS, x, 46, z0 - 30, { rz: Math.PI / 2 })); for (let i = 0; i < 6; i++) { const X = x0 + 30 + i * (w - 60) / 5; metal.push(put(tube([[X, 46, z0 - 30], [X, 24, z0 - 24], [X, 20, z0]], 4, 10), BRASS), put(ball(8), BRASS, X, 46, z0 - 30)); }
    { const X = x1 - 20, d = HALL.z - z1; wood.push(put(block(38, h - 14, d), WALNUT, X, (h - 14) / 2, z1 + d / 2), put(cushion(52, 18, d + 6, 5), HONEY, X, h - 8, z1 + d / 2)); }
    // The pastry display: glass, brass edges, two shelves of croissants and cakes under it
    const t = inside(wood, -340, h, 666); t(block(180, 12, 104), WALNUT, 0, 6, 0); metal.push(...[-1, 1].flatMap(a => [-1, 1].map(b => put(cyl(2.4, 2.4, 96, 8), BRASS, -340 + a * 87, h + 60, 666 + b * 49)))); metal.push(...[-1, 1].map(b => put(cyl(2.4, 2.4, 176, 8), BRASS, -340, h + 109, 666 + b * 49, { rz: Math.PI / 2 }))); wood.push(put(block(182, 5, 106), HONEY, -340, h + 111, 666)); shiny.push(put(block(168, 2.5, 80), 0xd8e4e6, -340, h + 60, 670));
    const horn = (out, X, Y, Z, turn) => { const q = inside(out, X, Y, Z, { ry: turn, s: 0.8 }); for (let i = -3; i <= 3; i++) q(ball(10 - Math.abs(i) * 2, 10), i % 2 ? 0xc9822c : 0xdb9a3e, i * 6.4, 7 - Math.abs(i) * 0.5, i * i * 1.5, { sx: 0.75 }); };
    for (let i = 0; i < 5; i++) { horn(wood, -405 + i * 33, h + 12, 646, 0.3 * (i % 3 - 1)); horn(wood, -405 + i * 33, h + 12, 680, 0.4 * (i % 2)); } for (let i = 0; i < 4; i++) { const c = [0x5a2f1a, 0xf0c8c8, 0xf6e2a0, 0x7a4426][i], X = -401 + i * 41; shiny.push(put(cyl(15, 15, 15, 20), c, X, h + 70, 670), put(cyl(15.4, 15.4, 4, 20), CREAM, X, h + 79, 670), put(ball(3.4), RED, X, h + 84, 670)); }
    const glass = new THREE.Mesh(new THREE.BoxGeometry(178, 98, 102), new THREE.MeshStandardMaterial({ color: 0xdfeff0, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false })); glass.position.copy(sheet(1, 1, null, -340, h + 60, 666).position); group.add(glass);
    // On the counter: a cake under its dome, syrups, a grinder, straws, the till, sugar
    shiny.push(put(lathe([[0, 0], [16, 0], [4, 5], [4, 14], [30, 18], [30, 21], [0, 21]], 28), WHITE, -170, h, 706), put(cyl(23, 23, 15, 26), 0x6a3a20, -170, h + 29, 706), put(cyl(23.5, 23.5, 4, 26), 0xf4d9c0, -170, h + 38, 706));
    for (let i = 0; i < 4; i++) { const X = 240 + i * 19, c = [0xb8641e, 0x7a2430, 0xd8a83a, 0x4a7a3a][i]; shiny.push(put(lathe([[0, 0], [7.5, 0], [8, 3], [8, 32], [3, 42], [3, 52], [0, 52]], 16), c, X, h, 708), put(cyl(8.4, 8.4, 14, 16), CREAM, X, h + 17, 708), put(cyl(3.6, 3.6, 8, 10), IRON, X, h + 55, 708)); }
    const g = inside(metal, 545, h, 696, { ry: 0.2 }); g(cushion(44, 86, 50, 6), 0x33373c, 0, 43, 0); g(cushion(48, 8, 60, 3), STEEL, 0, 4, 4); g(lathe([[0, 0], [12, 0], [30, 34], [31, 48], [0, 48]], 24), 0x6a4a34, 0, 88, 0); g(cyl(32, 32, 5, 24), IRON, 0, 138, 0); g(cushion(14, 26, 22, 3), STEEL, 0, 56, -30); g(cyl(9, 9, 8, 16), BRASS, 15, 70, -26, { rx: Math.PI / 2 });
    shiny.push(put(lathe([[0, 0], [15, 0], [19, 12], [17, 22], [12, 25], [0, 25]], 22), WHITE, -190, h, 630), put(cyl(5, 5, 4, 12), STEEL, -190, h + 27, 630)); for (let i = 0; i < 6; i++) wood.push(put(block(5, 5, 5), WHITE, -168 + i * 7, h + 3, 630 + (i % 3) * 9, { ry: i }));
    const Z = HALL.z; // The back bar: white tiles, shelves, jars, bottles, the little old machine, cups in stacks
    const tiles = canvasTexture(1024, 512, (c, W, H) => { c.fillStyle = '#b9b2a4'; c.fillRect(0, 0, W, H); for (let j = 0; j < 12; j++) for (let i = -1; i < 17; i++) { const l = rnd(88, 96); c.fillStyle = `hsl(42, 24%, ${l}%)`; c.fillRect((i + (j % 2) / 2) * W / 16 + 1.5, j * H / 12 + 1.5, W / 16 - 3, H / 12 - 3); } });
    group.add(sheet(BACKBAR.w, 170, surface(tiles, 0.3), BACKBAR.x, 290, Z - 4, { rx: 0, ry: Math.PI })); wood.push(put(block(BACKBAR.w, 196, 46), WALNUT, BACKBAR.x, 98, Z - 24), put(cushion(BACKBAR.w + 10, 14, 58, 4), HONEY, BACKBAR.x, 203, Z - 27)); for (let i = 0; i < 10; i++) wood.push(put(cushion(BACKBAR.w / 10 - 14, 150, 6, 3), OAK, BACKBAR.x + (i - 4.5) * BACKBAR.w / 10, 104, Z - 49)); for (let i = 0; i < 10; i++) metal.push(put(ball(4, 10), BRASS, BACKBAR.x + (i - 4.5) * BACKBAR.w / 10 + (i % 2 ? -34 : 34), 112, Z - 54));
    for (const [X, wide, y] of [[400, 360, 386], [400, 360, 476], [-240, 300, 386]]) { wood.push(put(cushion(wide, 12, 40, 3), OAK, X, y, Z - 22)); for (const s of [-1, 1]) metal.push(put(tube([[X + s * wide * 0.4, y - 30, Z - 4], [X + s * wide * 0.4, y - 8, Z - 8], [X + s * wide * 0.4, y - 7, Z - 36]], 2.4, 8), IRON)); }
    for (let i = 0; i < 11; i++) for (const y of [392, 482]) { const X = 240 + i * 32, c = [0x5a3a22, 0xd9b26a, 0x8a3a2a, 0xe9dcc0, 0x6f8a4a, 0x3f2a1c][(i + (y > 400 ? 2 : 0)) % 6], tall = 26 + (i * 7 + y) % 14; shiny.push(put(cyl(10, 10, tall, 16), c, X, y + tall / 2, Z - 22), put(cyl(10.6, 10.6, 5, 16), i % 2 ? BRASS : IRON, X, y + tall + 2.5, Z - 22), put(cyl(10.3, 10.3, 9, 16), CREAM, X, y + tall * 0.45, Z - 22)); }
    for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) shiny.push(put(lathe([[0, 0], [6, 0], [10, 9], [9, 9], [5, 1], [0, 1]], 14), WHITE, -366 + i * 42, 393 + k * 7, Z - 24));
    const old = inside(metal, -260, 210, Z - 30, { ry: Math.PI }); old(cushion(110, 66, 40, 6), 0x9a3a2e, 0, 40, 0); old(cushion(118, 8, 48, 3), STEEL, 0, 4, 2); old(cushion(118, 8, 46, 3), STEEL, 0, 76, 0); for (const s of [-1, 1]) { old(cyl(7, 7, 8, 14), STEEL, s * 26, 34, 24); old(cyl(2.4, 3, 26, 8), IRON, s * 26, 28, 38, { rx: Math.PI / 2 }); } old(cyl(8, 8, 3, 18), WHITE, 0, 60, 21, { rx: Math.PI / 2 });
    for (let i = 0; i < 9; i++) shiny.push(put(lathe([[0, 0], [8, 0], [8, 26], [3, 36], [3, 48], [0, 48]], 14), [BOTTLE, 0x6a2a1a, 0xc9a24a][i % 3], -60 + i * 34, 210, Z - 20)); for (let i = 0; i < 5; i++) shiny.push(put(cyl(11 - i * 0.2, 8, 24, 16), i % 2 ? 0xcaa57a : CREAM, 330 + i * 34, 222, Z - 26));
    // The boards with the menu, over it all
    const boards = [[-240, 'Coffee', [['Espresso', '£2.10'], ['Flat white', '£3.20'], ['Latte', '£3.40'], ['Mocha', '£3.60'], ['Tea, obviously', '£1.90']]], [50, 'Today', [['Scones & cream', '£3.80'], ['Apple crumble', '£4.50'], ['Carrot cake', '£4.20'], ['Beans on toast', '£5.00'], ['No ants, please', '£0.00']]]];
    for (const [X, title, lines] of boards) { group.add(sheet(220, 146, surface(chalkboard(rnd, title, lines), 0.95), X, 560, Z - 6, { rx: 0, ry: Math.PI })); wood.push(put(block(232, 9, 8), HONEY, X, 636, Z - 6), put(block(232, 9, 8), HONEY, X, 484, Z - 6), put(block(9, 150, 8), HONEY, X - 113, 560, Z - 6), put(block(9, 150, 8), HONEY, X + 113, 560, Z - 6)); }
}

// --- The room of the guests ---------------------------------------------------------------------------------------------------------------
function guests(group, wood, shiny, metal, matt, rnd) {
    const setting = (x, y, z, turn = 0) => { const t = inside(shiny, x, y, z, { ry: turn }); t(lathe([[0, 0], [18, 1], [27, 4], [27, 6], [17, 3], [0, 2]], 26), WHITE); const m = inside(metal, x, y, z, { ry: turn }); for (const s of [-1, 1]) m(cushion(2.6, 1.4, 42, 0.6), STEEL, s * 34, 1, 0); matt.push(put(cushion(20, 2, 26, 1), 0x8a2a26, x + Math.cos(turn) * 48, y + 1, z - Math.sin(turn) * 48, { ry: turn })); };
    const table = (x, y, z) => { shiny.push(put(cyl(5, 6, 15, 12), WHITE, x, y + 7, z + 6), put(cyl(5, 6, 15, 12), 0x4a3426, x + 13, y + 7, z + 9)); const t = inside(shiny, x - 14, y, z - 4); t(lathe([[0, 0], [8, 0], [9, 5], [5, 16], [6, 22], [5, 22], [4, 16], [0, 4]], 16), 0xa8c8d0); const f = inside(matt, x - 14, y, z - 4); f(cyl(0.7, 0.7, 26, 5), GREEN, 0, 26, 0, { rz: 0.12 }); f(ball(5, 10), 0xe8b63a, -2, 40, 0); f(ball(4, 10), RED, 5, 34, 1); };
    for (const { x, z, r, h } of TABLES) { wood.push(put(cyl(r, r, 9, 48), HONEY, x, h - 4.5, z), put(new THREE.TorusGeometry(r - 2, 4, 8, 48), OAK, x, h - 5, z, { rx: Math.PI / 2 })); metal.push(put(cyl(13, 16, h - 14, 18), IRON, x, h / 2, z), put(cyl(46, 60, 9, 32), IRON, x, 5, z)); for (const e of [0.35, 1.9, 4.1]) setting(x + Math.sin(e) * 98, h, z + Math.cos(e) * 98, e); table(x - 40, h, z - 52); }
    for (const [x, z, ry] of CHAIRS) { const t = inside(wood, x, 0, z, { ry }); for (const a of [-1, 1]) for (const b of [-1, 1]) t(cyl(6, 4.6, 108, 12), WALNUT, a * 45, 54, b * 43, { rz: a * 0.04, rx: -b * 0.04 }); t(cushion(CHAIR.seat, 14, CHAIR.seat - 4, 7, 3), LEATHER, 0, 113, 0); t(cushion(CHAIR.seat - 6, 9, CHAIR.seat - 10, 3), OAK, 0, 102, 0); for (const a of [-1, 1]) t(cyl(4.6, 5.8, 124, 12), WALNUT, a * 46, 174, -50, { rx: -0.1 }); for (const y of [160, 190, 222]) t(cushion(CHAIR.seat - 10, 18, 7, 3.4), OAK, 0, y, -51 - (y - 112) * 0.09); for (const a of [-1, 1]) t(cyl(3, 3, 88, 8), WALNUT, a * 46, 46, 0, { rx: Math.PI / 2 }); }
    for (const [x, z] of STOOLS) { metal.push(put(cyl(30, 38, 8, 28), IRON, x, 4, z), put(cyl(6, 7, STOOL.h - 18, 14), BRASS, x, (STOOL.h - 18) / 2, z), put(new THREE.TorusGeometry(28, 3, 8, 30), BRASS, x, 52, z, { rx: Math.PI / 2 }), ...[0, 1].map(i => put(cyl(2.2, 2.2, 54, 8), BRASS, x, 52, z, { rx: Math.PI / 2, ry: 0, rz: i * Math.PI / 2 }))); matt.push(put(cyl(STOOL.r, STOOL.r - 4, 16, 32), LEATHER, x, STOOL.h - 9, z)); metal.push(put(new THREE.TorusGeometry(STOOL.r - 1, 2.6, 8, 36), BRASS, x, STOOL.h - 14, z, { rx: Math.PI / 2 })); }
    for (const { x, z } of BOOTHS) {
        for (const s of [-1, 1]) {
            const Z = z + s * BOOTH.gap, D = BOOTH.bench[0] / 2; wood.push(put(block(BOOTH.w, 60, BOOTH.bench[0] - 4), WALNUT, x, 30, Z)); for (let i = 0; i < 4; i++) { const X = x - BOOTH.w / 2 + (i + 0.5) * BOOTH.w / 4; matt.push(put(cushion(BOOTH.w / 4 - 1, 50, BOOTH.bench[0] + 4, 13, 4), HIDE, X, 87, Z), put(cushion(BOOTH.w / 4 - 1, 122, 22, 10, 0), i % 2 ? LEATHER : 0x853a22, X, 172, Z + s * (D - 4))); for (const y of [146, 180, 212]) metal.push(put(ball(2.6, 8), BRASS, X, y, Z + s * (D - 15.5))); }
            wood.push(put(cushion(BOOTH.w + 8, 14, 32, 5), OAK, x, 236, Z + s * (D + 7)), put(block(BOOTH.w, 226, 10), WALNUT, x, 113, Z + s * (D + 13))); metal.push(...Array.from({ length: 12 }, (_, i) => put(ball(2, 6), BRASS, x - BOOTH.w / 2 - 1, 30 + i * 17, Z + s * (D + 5))));
        }
        wood.push(put(cushion(BOOTH.table[0], 12, BOOTH.table[2], 6), HONEY, x + 15, 194, z)); metal.push(put(block(20, 182, 20), IRON, x + 15, 94, z), put(cushion(130, 7, 80, 3), IRON, x + 15, 4, z)); for (const s of [-1, 1]) setting(x + 62, 200, z + s * 46, 0.1); table(x + 124, 200, z - 4);
    }
    // Copper lamps on long wires, each at its own height: a wide dome with a stepped neck, bright inside, a warm bulb and its pool of light
    const lit = [], { r, h } = LAMP;
    for (const [x, y, z] of LAMPS) {
        const t = inside(metal, x, y, z), g = inside(lit, x, y, z), cord = HALL.h - y - h; t(lathe([[r - 2, 0], [r, 1], [r, 5], [r - 5, 10], [r - 13, 24], [r - 26, 36], [22, 45], [17, 48], [16, 58], [19, 59], [19, 63], [12, 66], [10, 76], [4, h], [0, h]], 40), COPPER); t(cyl(1.6, 1.6, cord, 6), 0x15161a, 0, h + cord / 2, 0); t(cyl(16, 18, 8, 20), IRON, 0, HALL.h - y - 4, 0);
        for (const [points, color] of [[[[r - 3, 1], [r - 8, 9]], 0x9a4f22], [[[r - 8, 9], [r - 15, 21]], 0xc97834], [[[r - 15, 21], [r - 28, 33]], 0xeda654], [[[r - 28, 33], [0, 42]], 0xffd48a]]) g(lathe(points, 40), color); g(ball(15, 18), 0xfff0c8, 0, 14, 0); g(cyl(8, 8, 14, 14), 0xb98a4a, 0, 32, 0);
    }
    group.add(new THREE.Mesh(bake(lit), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })));
    const under = ([x, , z], i) => (i < 4 ? [2.4, 640, 0.34] : i < 7 ? [204.5, 320, 0.36] : [COUNTER.h + 1.5, 260, 0.3]).concat(x, z);
    group.add(glows([...LAMPS.flatMap((l, i) => { const [y, w, k, x, z] = under(l, i); return [{ at: [x, l[1] - 3, z], w: 250, h: 250, color: 0xffb060, k: 0.42, rx: Math.PI / 2 }, { at: [x, y, z], w, h: w, color: 0xffa04a, k, rx: -Math.PI / 2 }, ...(i > 3 && i < 7 ? [{ at: [x, 2.4, z], w: 620, h: 620, color: 0xffa04a, k: 0.16, rx: -Math.PI / 2 }] : [])]; }),
        ...WINDOWS.map(z => ({ at: [-HALL.x + 10, WIN.y0 + 230, z], w: 620, h: 800, color: 0xc4d6e4, k: 0.2, ry: Math.PI / 2 })), { at: [70, 440, HALL.z - 20], w: 1060, h: 460, color: 0xffb060, k: 0.18, ry: Math.PI }]));
    // The door: bottle green, panes of glass, a bell; the mat before it. A dartboard, pictures of ships and of the Queen's horse
    const s1 = 1.3, d = inside(wood, 0, 0, -HALL.z + 6, { s: s1 }), pane = inside(shiny, 0, 0, -HALL.z + 6, { s: s1 }), knob = inside(metal, 0, 0, -HALL.z + 6, { s: s1 }); d(block(250, 460, 8), WALNUT, 0, 230, 0); for (const s of [-1, 1]) { d(cushion(104, 420, 10, 4), BOTTLE, s * 55, 214, 5); d(cushion(80, 120, 8, 4), 0x274b36, s * 55, 84, 9); pane(block(74, 220, 4), 0xf6d9a2, s * 55, 300, 10); d(block(5, 220, 7), BOTTLE, s * 55, 300, 13); for (const y of [246, 300, 354]) d(block(74, 5, 7), BOTTLE, s * 55, y, 13); knob(cyl(3, 3, 60, 10), BRASS, s * 12, 210, 20); } d(cushion(270, 22, 20, 6), OAK, 0, 452, 6);
    const sign = canvasTexture(512, 128, (c, w, h) => { c.fillStyle = '#1f3d2c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9a94a'; c.lineWidth = 6; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#e9c069'; c.textAlign = 'center'; c.font = '700 58px Georgia, serif'; c.fillText('The Brick & Bean', w / 2, 82); }); group.add(sheet(340, 85, surface(sign, 0.6), 0, 664, -HALL.z + 6, { rx: 0 }));
    const picture = (i, x, y, z, ry, w, h) => { const m = canvasTexture(256, 192, (c, W, H) => { c.fillStyle = ['#c9b98a', '#9fb2b0', '#b9a78f', '#d9cfae'][i % 4]; c.fillRect(0, 0, W, H); if (i % 2) { c.fillStyle = '#5f7f86'; c.fillRect(0, H * 0.62, W, H); c.fillStyle = '#4a2f1c'; c.beginPath(); c.moveTo(70, 116); c.lineTo(190, 116); c.lineTo(168, 142); c.lineTo(88, 142); c.fill(); c.fillStyle = '#f2ead6'; for (const [a, b, q] of [[96, 56, 22], [130, 40, 28], [162, 62, 18]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + q * 1.5, b + 30, a, 112); c.fill(); } } else { c.fillStyle = '#6f8a4e'; c.fillRect(0, H * 0.66, W, H); c.fillStyle = '#5a3320'; c.beginPath(); c.ellipse(126, 96, 52, 22, 0, 0, TAU); c.fill(); for (const a of [86, 100, 152, 166]) c.fillRect(a, 104, 7, 50); c.beginPath(); c.moveTo(164, 92); c.lineTo(196, 46); c.lineTo(216, 60); c.lineTo(186, 104); c.fill(); } c.fillStyle = 'rgba(90,60,20,0.16)'; c.fillRect(0, 0, W, H); }); const s = sheet(w, h, surface(m, 0.7), x, y, z, { rx: 0, ry }); group.add(s); const t = inside(wood, x, y, z, { ry }); for (const k of [-1, 1]) { t(cushion(w + 18, 10, 9, 3), 0xb48a3a, 0, k * (h / 2 + 3), 2); t(cushion(10, h + 10, 9, 3), 0xb48a3a, k * (w / 2 + 3), 0, 2); } };
    [[HALL.x - 8, 420, -240], [HALL.x - 8, 440, -490], [HALL.x - 8, 410, -740], [HALL.x - 8, 430, 480]].forEach(([x, y, z], i) => picture(i, x, y, z, -Math.PI / 2, i % 2 ? 140 : 190, i % 2 ? 107 : 142)); picture(1, -440, 420, -HALL.z + 8, 0, 210, 158); picture(2, 440, 430, -HALL.z + 8, 0, 180, 136);
    const dart = canvasTexture(256, 256, (c, w) => { const m = w / 2; c.fillStyle = '#17181a'; c.beginPath(); c.arc(m, m, m, 0, TAU); c.fill(); for (let i = 0; i < 20; i++) for (const [r, q, a, b] of [[0.8, 0.74, '#b9382c', '#2f7a46'], [0.74, 0.48, '#17181a', '#efe2bd'], [0.48, 0.42, '#b9382c', '#2f7a46'], [0.42, 0.1, '#17181a', '#efe2bd']]) { c.fillStyle = i % 2 ? a : b; const e = (i - 0.5) / 20 * TAU; c.beginPath(); c.arc(m, m, m * r, e, e + TAU / 20); c.arc(m, m, m * q, e + TAU / 20, e, true); c.fill(); } c.fillStyle = '#2f7a46'; c.beginPath(); c.arc(m, m, m * 0.1, 0, TAU); c.fill(); c.fillStyle = '#b9382c'; c.beginPath(); c.arc(m, m, m * 0.045, 0, TAU); c.fill(); }); const target = sheet(1, 1, surface(dart, 0.9), HALL.x - 14, 400, 190, { rx: 0, ry: -Math.PI / 2 }); target.geometry.dispose(); target.geometry = new THREE.CircleGeometry(48, 40); group.add(target); metal.push(put(cyl(1, 1, 24, 6), STEEL, HALL.x - 24, 404, 184, { rz: 1.4 }), put(cyl(1, 1, 24, 6), STEEL, HALL.x - 24, 390, 202, { rz: 1.7 }));
    // Barrel table, plant, coat stand with a coat and an umbrella
    let t = inside(wood, 830, 0, 470); t(lathe([[0, 0], [50, 0], [60, 50], [62, 85], [60, 120], [50, 168], [0, 168]], 28), HONEY); for (const y of [20, 60, 110, 150]) metal.push(put(new THREE.TorusGeometry(y > 40 && y < 130 ? 61 : 54.5, 3, 6, 32), IRON, 830, y, 470, { rx: Math.PI / 2 })); t(cushion(70, 10, 48, 4), 0x24507a, 0, 175, 0, { ry: 0.4 }); t(cushion(62, 9, 44, 4), RED, 4, 184, 2, { ry: 0.1 });
    t = inside(matt, -870, 0, 640); t(lathe([[0, 0], [30, 0], [42, 62], [46, 62], [46, 74], [0, 72]], 24), 0x8a4a30); for (let i = 0; i < 26; i++) { const e = i * 2.4, q = 0.3 + (i % 6) * 0.16; t(cushion(16, 3, 74, 1.5, 1.2), i % 3 ? GREEN : 0x3c7440, Math.sin(e) * 26, 92 + (i % 6) * 12, Math.cos(e) * 26, { ry: e, rx: -1.25 + q, order: 'YXZ' }); }
    t = inside(wood, -890, 0, -930); t(cyl(5, 6, 226, 12), OAK, 0, 113, 0); for (let i = 0; i < 4; i++) { t(cyl(3.4, 4.4, 50, 8), OAK, Math.cos(i * TAU / 4) * 18, 12, Math.sin(i * TAU / 4) * 18, { ry: -i * TAU / 4, rz: 1.1 }); t(tube([[0, 200, 0], [Math.cos(i * TAU / 4) * 18, 206, Math.sin(i * TAU / 4) * 18], [Math.cos(i * TAU / 4) * 24, 222, Math.sin(i * TAU / 4) * 24]], 2.8, 10), OAK); } matt.push(put(cushion(46, 128, 22, 10), 0x46536a, -870, 138, -916, { ry: 0.6 }), put(cushion(15, 104, 13, 6), 0x3f4b60, -896, 146, -896, { ry: 0.6, rz: 0.08 })); wood.push(put(cyl(1, 6, 96, 8), 0x1f3d5a, -914, 66, -950, { rz: 0.1 }));
    // What has been dropped: beans, sugar, a napkin, a spoon as long as the tank
    for (let i = 0; i < 70; i++) wood.push(put(ball(3.2, 8), i % 4 ? 0x4a2814 : 0x5c3520, rnd(-420, 340), 2, rnd(340, 570), { sx: 1.35, sy: 0.7, ry: rnd(0, 6) })); matt.push(put(cushion(60, 3, 60, 1), CREAM, -330, 2, 90, { ry: 0.5 }), put(cushion(46, 3, 40, 1), 0xa8c8d8, 470, 2, -420, { ry: 0.2 })); metal.push(put(cushion(5, 3, 90, 1.4), STEEL, 330, 3, 60, { ry: 0.9 }), put(ball(12, 14), STEEL, 330 + Math.sin(0.9) * 52, 3, 60 + Math.cos(0.9) * 52, { sy: 0.25, sz: 1.5, ry: 0.9 }));
    // The tray where the castle is to stand: silver, with a doily
    metal.push(put(cyl(150, 146, 3, 64), 0xaab2b8, CASTLE.x, 1.5, CASTLE.z), put(new THREE.TorusGeometry(150, 4, 8, 72), STEEL, CASTLE.x, 3, CASTLE.z, { rx: Math.PI / 2 }));
    const lace = canvasTexture(512, 512, (c, w) => { const m = w / 2; c.clearRect(0, 0, w, w); c.fillStyle = '#fbf8f0'; c.beginPath(); for (let i = 0; i <= 240; i++) { const e = i / 240 * TAU, r = m * (0.94 + 0.045 * Math.abs(Math.sin(e * 12))); c.lineTo(m + Math.cos(e) * r, m + Math.sin(e) * r); } c.fill(); c.globalCompositeOperation = 'destination-out'; for (const [r, n, q] of [[0.88, 48, 5], [0.8, 36, 8], [0.7, 48, 4]]) for (let i = 0; i < n; i++) { const e = i / n * TAU; c.beginPath(); c.arc(m + Math.cos(e) * m * r, m + Math.sin(e) * m * r, q, 0, TAU); c.fill(); } }); group.add(Object.assign(sheet(256, 256, new THREE.MeshStandardMaterial({ map: lace, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), CASTLE.x, 3.6, CASTLE.z)));
}
/** The sugar carton, burst open on its side, and what ran out of it. */
function carton(group, wood, matt, rnd) {
    const label = canvasTexture(512, 256, (c, w, h) => { c.fillStyle = '#2b5fa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7f3e8'; c.fillRect(0, h * 0.2, w, h * 0.6); c.fillStyle = '#c8302a'; c.textAlign = 'center'; c.font = '800 92px Georgia, serif'; c.fillText('SUGAR', w / 2, h * 0.58); c.fillStyle = '#2b5fa8'; c.font = '600 34px Georgia, serif'; c.fillText('CUKIER W KOSTKACH', w / 2, h * 0.74); });
    const t = inside(matt, CARTON.x, 0, CARTON.z, { ry: CARTON.yaw }), { w, h, d } = CARTON, C = 0x2b5fa8; for (const [a, b, e, x, y, z] of [[w, 4, d, 0, 2, 0], [w, 4, d, 0, h - 2, 0], [w, h, 4, 0, h / 2, d / 2 - 2], [4, h, d, -w / 2 + 2, h / 2, 0], [4, h, d, w / 2 - 2, h / 2, 0]]) t(block(a, b, e), C, x, y, z); t(block(w - 10, h - 10, 3), 0x1a1410, 0, h / 2, d / 2 - 8); t(block(w, 3, 40), 0x3a70ba, 0, 3, -d / 2 - 18, { rx: 0.06 }); t(block(w, 3, 38), 0x3a70ba, 0, h + 8, -d / 2 - 12, { rx: 0.7 });
    const m = sheet(w, h, surface(label, 0.8), 0, 0, 0); m.rotation.set(-Math.PI / 2, 0, CARTON.yaw + Math.PI, 'XYZ'); m.scale.y = d / h; m.position.x = CARTON.x; m.position.z = CARTON.z; m.position.y += h + 0.8; group.add(m);
    const s = inside(wood, CARTON.x, 0, CARTON.z, { ry: CARTON.yaw }); for (let i = 0; i < 40; i++) { const z = -d / 2 + rnd(-90, 50), k = i % 7 ? 13 : 9; s(cushion(k, k, k, 1.4), WHITE, rnd(-70, 70) * (z < -d / 2 ? 1.25 : 1), k / 2 + (z > -d / 2 ? rnd(0, 44) : 0), z, { ry: rnd(0, 3), rx: i % 3 ? 0 : 0.3 }); }
}

export const buildCafe = arena => {
    const group = new THREE.Group(), wood = [], matt = [], shiny = [], metal = [], rnd = stream(41); group.name = 'toybox:cafe';
    floors(group, rnd); shell(group, wood, metal, matt, rnd); counter(group, wood, shiny, metal, rnd); guests(group, wood, shiny, metal, matt, rnd); carton(group, wood, matt, rnd);
    group.add(contactShadows(arena.solids.filter(s => s.id !== 'duct')));
    for (const [parts, look] of [[wood, { roughness: 0.58 }], [matt, { roughness: 0.95, side: THREE.DoubleSide }], [shiny, { roughness: 0.22, metalness: 0.02, side: THREE.DoubleSide }], [metal, { roughness: 0.3, metalness: 0.45, side: THREE.DoubleSide }]]) {
        const mesh = new THREE.Mesh(groundShade(bake(parts), 60, 0.72), kitMaterial({ flatShading: false, metalness: 0, ...look })); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
    return { group, blades: null };
};
