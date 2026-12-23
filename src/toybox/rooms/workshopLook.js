/**
 * Grandfather's workshop as it stands before anything is switched on: bench and tool wall, the big table with its railway,
 * shelves, stove, and what he meant to repair one day. What moves in the mission is in workshopModels.js; the solids and the
 * measures both follow are in workshopMap.js.
 *
 *   buildWorkshop   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { along } from '../toys.js';
import { ball, block, canvasTexture, contactShadows, cushion, cyl, glows, groundShade, inside, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { HALL, LINE, LOOP, SHOP, TOP } from './workshopMap.js';

const TAU = Math.PI * 2, OAK = 0xb98650, PINE = 0xd2a566, DARK = 0x33383f, STEEL = 0xaab4bf, RED = 0xc93c2f, TEAL = 0x2f7f86, YELLOW = 0xeab02a, CREAM = 0xf1e6cd, GREEN = 0x4c7a50, RUST = 0x9a5a34, RUBBER = 0x26282c, BRASS = 0xd2a552;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const hang = (matt, x, y, ry = 0) => inside(matt, x, y, HALL.z - 9, { ry: Math.PI, rz: ry });

function shell(group, wood, matt, arena) {
    const rnd = stream(37), { x: X, z: Z, h: H } = HALL;
    const concrete = canvasTexture(1024, 1024, (ctx, w, h) => {
        ctx.fillStyle = '#b3aa9c'; ctx.fillRect(0, 0, w, h); speckle(ctx, w, h, rnd, 9000, ['rgba(255,250,235,0.16)', 'rgba(60,50,40,0.13)', 'rgba(120,100,80,0.12)'], 0.8, 3.4);
        for (let i = 0; i < 12; i++) { const x = rnd(80, w - 80), y = rnd(80, h - 80), r = rnd(20, 70), g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(40,32,28,${rnd(0.16, 0.4)})`); g.addColorStop(1, 'rgba(40,32,28,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); }
        ctx.strokeStyle = 'rgba(50,42,36,0.55)'; ctx.lineWidth = 3; for (const k of [0.5]) { ctx.beginPath(); ctx.moveTo(0, h * k); ctx.lineTo(w, h * k); ctx.moveTo(w * k, 0); ctx.lineTo(w * k, h); ctx.stroke(); }
        ctx.lineWidth = 1.4; for (let i = 0; i < 6; i++) { let x = rnd(0, w), y = rnd(0, h); ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 9; k++) ctx.lineTo(x += rnd(-34, 34), y += rnd(-10, 34)); ctx.stroke(); }
    });
    group.add(sheet(2 * X, 2 * Z, surface(concrete, 0.8), 0, 0, 0));
    const wall = canvasTexture(1024, 512, (ctx, w, h) => { // whitewashed blocks, a green band of oil paint below
        ctx.fillStyle = '#d9cfb8'; ctx.fillRect(0, 0, w, h); for (let j = 0; j < 10; j++) for (let i = -1; i < 9; i++) { ctx.fillStyle = `hsl(42, 30%, ${rnd(78, 85)}%)`; ctx.fillRect((i + (j % 2) / 2) * w / 8 + 2, j * h / 10 + 2, w / 8 - 4, h / 10 - 4); }
        ctx.fillStyle = 'rgba(74,122,96,0.82)'; ctx.fillRect(0, h * 0.66, w, h * 0.34); ctx.fillStyle = 'rgba(40,70,56,0.9)'; ctx.fillRect(0, h * 0.655, w, 4); speckle(ctx, w, h, rnd, 2600, ['rgba(255,255,255,0.12)', 'rgba(70,50,30,0.045)'], 0.6, 2);
    });
    const paint = surface(wall, 0.9); group.add(sheet(2 * X, H, paint, 0, H / 2, Z, { rx: 0, ry: Math.PI }), sheet(2 * X, H, paint, 0, H / 2, -Z, { rx: 0 }), sheet(2 * Z, H, paint, X, H / 2, 0, { rx: 0, ry: -Math.PI / 2 }), sheet(2 * Z, H, paint, -X, H / 2, 0, { rx: 0, ry: Math.PI / 2 }));
    group.add(sheet(2 * X, 2 * Z, new THREE.MeshStandardMaterial({ color: 0xcdb68e, roughness: 1, emissive: 0x2a241a }), 0, H, 0, { rx: Math.PI / 2 }));
    for (let x = -600; x <= 600; x += 200) wood.push(put(block(26, 30, 2 * Z), OAK, x, H - 15, 0)); for (const s of [-1, 1]) matt.push(put(block(2 * X, 22, 14), STEEL, 0, 654, s * 566), put(block(2 * X, 6, 34), STEEL, 0, 642, s * 566)); // the crane's rails
    // The window over the stove side, evening sun in it; the garage door in the south wall
    const pane = canvasTexture(256, 256, (ctx, w, h) => { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffe9b0'); g.addColorStop(0.6, '#ffd287'); g.addColorStop(1, '#8fae62'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { ctx.fillStyle = `hsla(${rnd(84, 104)}, 34%, ${rnd(32, 46)}%, 0.85)`; ctx.beginPath(); ctx.arc(i * w / 8, h * rnd(0.86, 1), rnd(20, 40), 0, TAU); ctx.fill(); } });
    group.add(sheet(300, 210, new THREE.MeshBasicMaterial({ map: pane }), -X + 3, 480, -40, { rx: 0, ry: Math.PI / 2 })); for (const z of [-196, -116, -40, 36, 116]) wood.push(put(cushion(14, 226, z === -196 || z === 116 ? 16 : 7, 2), CREAM, -X + 7, 480, z)); for (const y of [370, 480, 590]) wood.push(put(cushion(14, y === 480 ? 7 : 16, 328, 2), CREAM, -X + 7, y, -40)); wood.push(put(cushion(40, 9, 350, 3), CREAM, -X + 18, 364, -40));
    group.add(glows([{ at: [-X + 14, 480, -40], w: 640, h: 520, color: 0xffd890, k: 0.26, ry: Math.PI / 2 }, { at: [-250, 1.4, -110], w: 640, h: 560, color: 0xffd890, k: 0.22, rx: -Math.PI / 2 }]));
    for (let j = 0; j < 6; j++) { matt.push(put(cushion(620, 82, 14, 4), 0x9fb1a6, 60, 46 + j * 86, -Z + 8)); for (let i = 0; i < 4; i++) matt.push(put(cushion(132, 58, 6, 3), 0x8ea297, -170 + i * 153, 46 + j * 86, -Z + 15)); } matt.push(put(cushion(60, 10, 14, 4), DARK, 60, 96, -Z + 24)); for (const s of [-1, 1]) matt.push(put(block(14, 530, 26), STEEL, 60 + s * 318, 265, -Z + 13));
    group.add(contactShadows(arena.solids));
}

// --- The table and the railway on it ---
function table(group, wood, matt) {
    const map = canvasTexture(1024, 512, (ctx, w, h) => { // grass and a road, painted on the boards by somebody small
        const rnd = stream(9); ctx.fillStyle = '#7fa865'; ctx.fillRect(0, 0, w, h); speckle(ctx, w, h, rnd, 9000, ['rgba(255,255,200,0.12)', 'rgba(40,80,30,0.12)'], 0.7, 2.2);
        const X = x => (x + 500) / 1000 * w, Y = z => (z + 270) / 540 * h; ctx.fillStyle = '#6fb3c9'; ctx.beginPath(); ctx.ellipse(X(150), Y(-60), 88, 40, 0.3, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e9ddb4'; ctx.lineWidth = 6; ctx.stroke();
        ctx.lineCap = 'round'; for (const [c, l, d] of [['#e9ddb4', 44, []], ['#6b6a68', 36, []], ['#f4ecd2', 3, [16, 14]]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.setLineDash(d); ctx.beginPath(); ctx.moveTo(X(-250), Y(90)); ctx.bezierCurveTo(X(-60), Y(140), X(-40), Y(-120), X(240), Y(60)); ctx.stroke(); } ctx.setLineDash([]);
        for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate(rnd(0, w), rnd(0, h)); ctx.fillStyle = 'rgba(190,150,96,0.5)'; for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.arc(rnd(-26, 26), rnd(-14, 14), rnd(2, 5), 0, 4); ctx.fill(); } ctx.restore(); }
    });
    const top = sheet(992, 532, surface(map, 0.9), 0, TOP + 0.6, 0); group.add(top);
    wood.push(put(cushion(1000, 25, 540, 4), PINE, 0, TOP - 13, 0)); for (const a of [-1, 1]) { for (const b of [-1, 1]) wood.push(put(block(28, TOP - 24, 28), OAK, a * 400, (TOP - 24) / 2, b * 200)); wood.push(put(block(20, 22, 400), OAK, a * 400, 60, 0)); } wood.push(put(block(800, 22, 20), OAK, 0, 60, 0));
    // Ballast, sleepers and rails along any line of points [x, z]
    const v = new THREE.Vector3(), lay = (at, length) => {
        const n = Math.round(length / 17), left = [], right = [];
        for (let i = 0; i < n; i++) { const a = at((i + 0.5) / n * length, v); wood.push(put(cushion(46, 4, 7.5, 1.4), i % 5 ? 0x7a5230 : 0x8d6138, v.x, TOP + 2.6, v.z, { ry: a })); }
        for (let i = 0; i <= n; i++) { const a = at(Math.min(length - 0.01, i / n * length), v), c = Math.cos(a) * 15, s = -Math.sin(a) * 15; left.push([v.x + c, TOP + 6.4, v.z + s]); right.push([v.x - c, TOP + 6.4, v.z - s]); }
        for (const r of [left, right]) matt.push(put(tube(r, 1.8, n, 5), STEEL, 0, 0, 0));
    };
    lay((s, out) => along(LOOP, s, out), LINE.length);
    LINE.points.forEach(({ s, to }, i) => { const o = new THREE.Vector3(); along(LOOP, s, o); lay((k, out) => { out.set(o.x + to[0] * k, 0, o.z + to[1] * k); return Math.atan2(to[0], to[1]); }, LINE.siding[i]); });
    // Station, a bridge of blocks, trees, a tunnelless hill
    const st = inside(matt, -262, TOP, 0); st(cushion(46, 10, 120, 3), CREAM, 0, 5, 0); st(cushion(34, 34, 52, 2), RED, 6, 27, 0); st(profile([[-26, 0], [0, 20], [26, 0]], 62, 1), DARK, 6, 44, 0); for (const z of [-14, 14]) st(cushion(2, 14, 10, 1), YELLOW, -11.5, 28, z); st(cyl(8, 8, 3, 20), CREAM, -12, 50, 0, { rz: Math.PI / 2 });
    for (const [x, z, k] of [[-150, 110, 1], [-120, 84, 0.8], [40, 118, 1.1], [226, 20, 0.9], [252, -36, 1.1], [-60, -112, 1], [-20, -92, 0.75], [450, 40, 1], [462, -20, 0.8], [-150, -60, 0.9]]) { matt.push(put(cyl(2.6 * k, 3.4 * k, 14 * k, 8), 0x7a5230, x, TOP + 7 * k, z)); for (let i = 0; i < 3; i++) matt.push(put(new THREE.ConeGeometry((17 - i * 4) * k, 20 * k, 10), i % 2 ? 0x4f8a4a : 0x437a42, x, TOP + (18 + i * 11) * k, z)); }
    const b = inside(wood, -60, TOP, 40); [[-24, 0, RED], [8, 0, YELLOW], [36, 0, TEAL], [-8, 20, 0x3b78c9], [22, 20, RED]].forEach(([x, y, c], i) => b(cushion(28, 19, 28, 2), c, x, y + 10, (i % 2) * 10 - 5, { ry: i * 0.3 }));
    const mug = inside(matt, 60, TOP, -40); mug(lathe([[0, 2], [17, 2], [18, 0], [19, 40], [17, 41], [16, 6], [0, 6]], 28), 0x3b6ea5); mug(cyl(16, 16, 1, 24), 0x3a2214, 0, 33, 0); mug(new THREE.TorusGeometry(11, 3, 8, 20), 0x3b6ea5, 22, 21, 0); matt.push(put(lathe([[0, 0], [15, 0], [15, 46], [7, 54], [5, 70], [0, 70]], 20), CREAM, 120, TOP, 60), put(cyl(15.4, 15.4, 24, 20), YELLOW, 120, TOP + 26, 60), put(cyl(4, 6, 12, 10), RED, 120, TOP + 72, 60));
}
/** At the sidings' ends: band saw, paint tins, vice; the charger by the station. */
function ends(wood, matt) {
    const s = inside(matt, 440, TOP, 180, { ry: -Math.PI / 2 }); s(cushion(92, 58, 72, 5), GREEN, 0, 29, 0); s(cushion(104, 7, 84, 2), STEEL, 0, 61, 0); s(cushion(40, 70, 22, 5), GREEN, 0, 95, -33); s(cushion(52, 50, 92, 10), GREEN, 0, 134, 0); s(cyl(20, 20, 54, 28), DARK, 0, 134, -14, { rz: Math.PI / 2 }); s(cyl(15, 15, 56, 24), YELLOW, 0, 134, -14, { rz: Math.PI / 2 }); s(cushion(1.4, 52, 9, 0.4), 0xe4e9ed, 0, 88, 20); for (let i = 0; i < 8; i++) s(profile([[0, 0], [4, 1.6], [0, 4]], 1.4), 0xe4e9ed, 0, 66 + i * 6, 24.6, { ry: -Math.PI / 2 }); s(cyl(6, 6, 8, 16), RED, 22, 38, 37, { rx: Math.PI / 2 }); s(cushion(50, 18, 2, 1), YELLOW, -8, 20, 37);
    const v = inside(matt, -442, TOP, -180, { ry: Math.PI / 2 }), BLUE = 0x3f6186; v(cushion(74, 14, 74, 4), BLUE, 0, 7, -2); v(cushion(50, 34, 44, 8), BLUE, 0, 30, -14); v(cushion(76, 28, 16, 4), BLUE, 0, 62, -4); v(cushion(76, 26, 14, 4), BLUE, 0, 62, 30); v(cushion(30, 22, 60, 5), BLUE, 0, 38, 16); for (const z of [5, 22]) v(cushion(78, 13, 4, 1), STEEL, 0, 68, z); v(cyl(5, 5, 40, 14), STEEL, 0, 38, 50, { rx: Math.PI / 2 }); v(cyl(3, 3, 70, 10), STEEL, 0, 38, 66, { rz: 1.1 }); for (const k of [-1, 1]) v(ball(5), STEEL, k * 31, 38 + k * 16, 66);
    for (const [x, z, r, h, c] of [[330, -245, 24, 54, 0x3b78c9], [280, -246, 20, 40, RED]]) { const t = inside(matt, x, TOP, z); t(cyl(r, r, h, 28), STEEL, 0, h / 2, 0); t(cyl(r + 0.6, r + 0.6, h * 0.6, 28), c, 0, h * 0.48, 0); t(cyl(r - 2, r - 2, 2, 24), c, 0, h, 0); t(new THREE.TorusGeometry(r, 1.8, 6, 28), STEEL, 0, h, 0, { rx: Math.PI / 2 }); for (let i = 0; i < 3; i++) t(cushion(5, 16 + i * 7, 3, 1.4), c, Math.sin(i * 0.5) * r, h - 9 - i * 3, Math.cos(i * 0.5) * r, { ry: i * 0.5 }); }
    const c = inside(matt, SHOP.charger[0] - 5, TOP, 0, { ry: Math.PI / 2 }); c(cushion(78, 24, 68, 6), DARK, 0, 12, 0); c(cushion(78, 60, 18, 6), DARK, 0, 32, -24); c(cushion(62, 14, 3, 1), YELLOW, 0, 48, -14); c(cushion(28, 6, 36, 2), 0x4a515b, 0, 26, 8);
    matt.push(put(tube([[-450, TOP + 14, 14], [-520, TOP + 6, 40], [-530, 80, 60], [-600, 6, 110], [-690, 10, 180], [-712, 120, 195], [-712, 280, 195]], 3.4, 40, 6), 0xe07a2a, 0, 0, 0)); // the lead to the wall switch
    const k = inside(wood, ...SHOP.knife, { ry: Math.PI / 2 }), m = inside(matt, ...SHOP.knife, { ry: Math.PI / 2 }); k(cushion(110, 170, 12, 4), OAK, 0, 0, -4); m(cushion(80, 130, 6, 3), 0x20242a, 0, 0, 5); for (const x of [-14, 14]) for (const y of [-42, 24]) { m(cushion(14, 16, 14, 2), 0xd98a4a, x, y, 12); m(cyl(3, 3, 6, 10), BRASS, x + 10 * Math.sign(x), y, 10, { rx: Math.PI / 2 }); } m(cushion(60, 14, 2, 1), YELLOW, 0, 72, 4);
}
/** The bench under the north wall and his tools over it, each on its painted shadow. */
function bench(group, wood, matt) {
    wood.push(put(cushion(1110, 26, 116, 4), PINE, -120, 238, 545), put(block(1080, 14, 90), OAK, -120, 50, 548)); for (let i = 0; i < 6; i++) wood.push(put(block(26, 226, 90), OAK, -654 + i * 213.6, 113, 548));
    for (let j = 0; j < 3; j++) { wood.push(put(cushion(180, 52, 8, 3), OAK, 306, 196 - j * 58, 494)); matt.push(put(cushion(44, 8, 10, 3), BRASS, 306, 196 - j * 58, 487)); }
    for (const [x, w, h, c] of [[-560, 110, 90, RED], [-350, 130, 70, TEAL], [-140, 100, 110, 0x9a7a4a], [90, 140, 80, 0x6a7078]]) matt.push(put(cushion(w, h, 70, 5), c, x, 58 + h / 2, 548), put(cushion(w * 0.5, 14, 3, 1), CREAM, x, 58 + h * 0.6, 512));
    const board = canvasTexture(1024, 300, (ctx, w, h) => { ctx.fillStyle = '#c8a06a'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(70,46,24,0.55)'; for (let y = 10; y < h; y += 16) for (let x = 8; x < w; x += 16) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); } });
    group.add(sheet(980, 270, surface(board, 0.9), -140, 440, HALL.z - 4, { rx: 0, ry: Math.PI })); for (const y of [302, 578]) wood.push(put(cushion(1000, 14, 12, 3), OAK, -140, y, HALL.z - 7));
    // Hammer, saw, spanners, pliers, screwdrivers, square, files
    let t = hang(matt, -570, 440); t(cushion(12, 150, 12, 5), OAK, 0, -20, 2); t(cushion(66, 24, 22, 5), DARK, 0, 62, 4); t(profile([[-33, -8], [-60, 4], [-33, 10]], 16, 1), DARK, 0, 62, 4);
    t = hang(matt, -400, 450, 0.12); t(profile([[-110, 10], [90, 34], [90, -34], [-110, -8]], 3), STEEL, 0, 0, 2); for (let i = 0; i < 24; i++) t(profile([[0, 0], [4, -6], [8, 0]], 3), STEEL, -106 + i * 8, -9 - i * 1.1, 2); t(new THREE.TorusGeometry(24, 10, 8, 20), OAK, 112, 0, 3, { sy: 1.3 });
    for (let i = 0; i < 6; i++) { t = hang(matt, -250 + i * 34, 470 - i * 5, 0); const k = 1 - i * 0.1; t(cushion(11 * k, 130 * k, 5, 2), STEEL, 0, 0, 2); for (const s of [-1, 1]) t(new THREE.TorusGeometry(11 * k, 5 * k, 6, 14, s > 0 ? 4.4 : TAU), STEEL, 0, s * 70 * k, 2, { rz: 2.6 }); }
    t = hang(matt, 0, 440); for (const s of [-1, 1]) { t(tube([[s * 3, 14, 2], [s * 20, -24, 2], [s * 15, -80, 2]], 6, 14, 8), RED); t(cushion(9, 44, 9, 3), DARK, s * 6, 34, 2, { rz: s * 0.1 }); } t(cyl(9, 9, 12, 16), STEEL, 0, 12, 3, { rx: Math.PI / 2 });
    for (let i = 0; i < 5; i++) { t = hang(matt, 80 + i * 32, 470); t(lathe([[0, 0], [8, 2], [10, 18], [7, 40], [9, 52], [0, 54]], 14), [RED, YELLOW, TEAL, GREEN, 0x3b78c9][i], 0, 0, 4); t(cyl(2.4, 2.4, 60 + i * 9, 8), STEEL, 0, -30 - i * 4, 4); }
    t = hang(matt, 280, 440); t(cushion(20, 130, 5, 2), OAK, 40, 0, 2); t(cushion(110, 16, 3, 1), STEEL, -14, -58, 2);
    // On the bench: a tin box with drawers, the radio, the grinder, jars of screws
    t = inside(matt, -480, 250, 555, { ry: Math.PI }); t(cushion(148, 90, 78, 4), TEAL, 0, 45, 0); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { t(cushion(31, 24, 4, 2), 0x9fd0cf, -53 + i * 35.4, 17 + j * 28, 39); t(ball(2.6, 8), BRASS, -53 + i * 35.4, 17 + j * 28, 43); }
    t = inside(wood, 120, 250, 560, { ry: Math.PI + 0.1 }); const r = inside(matt, 120, 250, 560, { ry: Math.PI + 0.1 }); t(cushion(118, 72, 50, 9), 0x8a4f2a, 0, 38, 0); r(cushion(56, 48, 4, 3), CREAM, -24, 38, 25); for (let i = 0; i < 7; i++) r(cushion(50, 2, 2, 0.8), 0x9a8a62, -24, 20 + i * 6, 27.4); r(cyl(15, 15, 5, 24), CREAM, 34, 48, 26, { rx: Math.PI / 2 }); r(cushion(2, 12, 2, 0.6), RED, 34, 53, 29); for (const x of [24, 44]) r(cyl(5, 5, 7, 14), BRASS, x, 20, 27, { rx: Math.PI / 2 }); r(tube([[46, 72, -14], [70, 150, -18]], 1.3, 3), STEEL);
    t = inside(matt, 330, 250, 545, { ry: Math.PI }); t(cushion(60, 14, 50, 4), DARK, 0, 7, 0); t(cyl(24, 24, 60, 26), GREEN, 0, 46, 0, { rz: Math.PI / 2 }); for (const s of [-1, 1]) { t(cyl(34, 34, 13, 30), s < 0 ? 0x8d8f94 : 0x5f8f86, s * 46, 46, 0, { rz: Math.PI / 2 }); t(cyl(7, 7, 16, 14), STEEL, s * 46, 46, 0, { rz: Math.PI / 2 }); t(cushion(17, 40, 30, 5), GREEN, s * 46, 66, -20); }
    for (let i = 0; i < 5; i++) { t = inside(matt, -340 + i * 46, 250, 566); t(cyl(17, 17, 38, 20), 0xcfe3e4, 0, 19, 0); t(cyl(15, 15, 24, 16), [STEEL, BRASS, DARK, RUST, STEEL][i], 0, 13, 0); t(cyl(18, 18, 8, 20), [RED, YELLOW, TEAL, RED, GREEN][i], 0, 41, 0); }
}
/** Shelves on the east wall, the stove, and the rest of the floor. */
function rest(wood, matt) {
    for (const y of [177, 387]) wood.push(put(cushion(96, 14, 526, 3), PINE, 672, y, -40)); for (const z of [226, -306]) wood.push(put(block(96, 480, 14), OAK, 672, 240, z));
    let t = inside(wood, 668, 184, 110, { ry: -Math.PI / 2 }); for (let j = 0; j < 4; j++) for (const s of [-1, 1]) t(cushion(130, 18, 5, 1), PINE, 0, 11 + j * 23, s * 38); for (const s of [-1, 1]) t(block(6, 90, 76), PINE, s * 62, 45, 0); for (let i = 0; i < 9; i++) matt.push(put(ball(17, 14), i % 3 ? 0xc8452f : 0xd9a13a, 650 + (i % 3) * 18, 262 + (i % 2) * 8, 66 + Math.floor(i / 3) * 40)); // apples from the garden
    matt.push(put(cyl(34, 34, 78, 28), 0xb8c4c9, 668, 223, -40), put(cyl(34.6, 34.6, 44, 28), YELLOW, 668, 220, -40), put(cushion(80, 98, 158, 8), 0x6a4a34, 668, 233, -190), put(cushion(84, 8, 40, 3), BRASS, 667, 250, -190), put(lathe([[0, 0], [30, 0], [30, 62], [10, 78], [7, 100], [0, 100]], 24), 0x3f7a4a, 668, 394, 60));
    t = inside(matt, 668, 394, -160, { ry: -Math.PI / 2 }); t(cushion(148, 48, 72, 5), RED, 0, 24, 0); t(profile([[-36, 0], [-22, 20], [22, 20], [36, 0]], 146, 1), RED, 0, 48, 0, { ry: Math.PI / 2 }); t(tube([[-34, 66, 0], [-30, 84, 0], [30, 84, 0], [34, 66, 0]], 4, 16), DARK); for (const x of [-44, 44]) t(cushion(14, 20, 5, 2), STEEL, x, 46, 37);
    // Tyres, the oil drum, the stove with its pipe
    for (let i = 0; i < 4; i++) { t = inside(matt, 560 + (i % 2) * 6 - 3, 22 + i * 42, -480, { ry: i }); t(new THREE.TorusGeometry(76, 23, 12, 40), RUBBER, 0, 0, 0, { rx: Math.PI / 2 }); for (let k = 0; k < 28; k++) t(cushion(9, 26, 8, 2), 0x1b1d20, Math.cos(k / 28 * TAU) * 97, 0, Math.sin(k / 28 * TAU) * 97, { ry: -k / 28 * TAU, rx: 0.3 }); }
    t = inside(matt, -600, 0, -460); t(lathe([[0, 0], [72, 0], [74, 4], [71, 10], [71, 72], [75, 76], [71, 80], [71, 148], [75, 152], [71, 156], [71, 220], [74, 228], [66, 228], [66, 222], [0, 222]], 40), 0x3f6186); t(cyl(9, 9, 5, 16), BRASS, 34, 225, 0); t(cushion(70, 60, 2, 1), YELLOW, 0, 114, 71);
    t = inside(matt, -640, 0, -230, { ry: Math.PI / 2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) t(cyl(6, 9, 26, 12), DARK, a * 48, 13, b * 44); t(cushion(124, 160, 118, 12), DARK, 0, 106, 0); t(cushion(136, 12, 130, 5), 0x4a515b, 0, 190, 0); t(cushion(84, 64, 8, 5), 0x4a515b, 0, 130, 60); t(cushion(58, 38, 4, 3), 0xff8a2a, 0, 130, 64); for (let i = 0; i < 5; i++) t(cushion(3, 40, 6, 1), DARK, -22 + i * 11, 130, 66); t(cushion(84, 34, 8, 4), 0x4a515b, 0, 62, 60); t(ball(6), BRASS, 34, 108, 68); t(lathe([[0, 0], [28, 0], [33, 10], [28, 30], [12, 40], [0, 42]], 26), 0x3b6ea5, -20, 197, 0); t(tube([[8, 214, 0], [24, 222, 0], [30, 234, 0]], 5, 8), 0x3b6ea5); matt.push(put(cyl(15, 15, 500, 20), 0x4a515b, -650, 450, -230)); for (const y of [240, 420, 600]) matt.push(put(cyl(18, 18, 10, 20), STEEL, -650, y, -230));
    // The sawhorse and a plank half cut through, the mower, his stool, a coil of rope
    for (const x of [-210, 10]) { t = inside(wood, x, 0, -460); t(block(26, 18, 74), OAK, 0, 118, 0); for (const s of [-1, 1]) t(block(12, 128, 12), OAK, 0, 58, s * 30, { rx: -s * 0.24 }); t(block(10, 10, 60), OAK, 0, 44, 0); } wood.push(put(cushion(420, 13, 46, 2), PINE, -100, 136, -460), put(cushion(2, 14, 30, 0.4), DARK, 60, 137, -470)); for (let i = 0; i < 26; i++) matt.push(put(new THREE.TorusGeometry(4 + (i % 3), 1.1, 4, 9, 4.4), PINE, 60 + Math.sin(i * 2.4) * (10 + i * 2.2), 3, -458 + Math.cos(i * 2.4) * (8 + i * 1.6), { rx: 1.2, ry: i }));
    t = inside(matt, 270, 0, -500, { ry: 0.5 }); t(cushion(112, 34, 120, 12), RED, 0, 38, 0); t(cyl(30, 34, 32, 26), DARK, 0, 68, 6); t(cyl(16, 22, 12, 20), STEEL, 0, 88, 6); for (const a of [-1, 1]) for (const b of [-1, 1]) { t(cyl(20, 20, 13, 24), RUBBER, a * 60, 20, b * 46, { rz: Math.PI / 2 }); t(cyl(10, 10, 15, 16), YELLOW, a * 60, 20, b * 46, { rz: Math.PI / 2 }); } t(tube([[-40, 46, -56], [-38, 150, -96], [38, 150, -96], [40, 46, -56]], 4, 24), STEEL);
    t = inside(wood, -560, 0, 330); t(cyl(46, 44, 14, 30), OAK, 0, 152, 0); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; t(cyl(6, 8, 154, 10), OAK, Math.cos(a) * 30, 74, Math.sin(a) * 30, { rz: Math.cos(a) * 0.12, rx: -Math.sin(a) * 0.12 }); }
    for (let i = 0; i < 6; i++) matt.push(put(new THREE.TorusGeometry(42 - (i % 2) * 5, 6, 8, 30), 0xcbb27a, 712 - i * 6, 360, 420, { ry: Math.PI / 2, sy: 1.3 })); matt.push(put(cyl(5, 5, 40, 12), DARK, 702, 414, 420, { rz: Math.PI / 2 }));
    // The lamp tubes over the table, dark for now (workshopPlay.js lights them)
    for (const z of [-90, 90]) { matt.push(put(cushion(420, 14, 44, 5), 0xdfe4e2, 60, 672, z)); }
}

export const buildWorkshop = arena => {
    const group = new THREE.Group(), wood = [], matt = [];
    group.name = 'toybox:workshop';
    shell(group, wood, matt, arena); table(group, wood, matt); ends(wood, matt); bench(group, wood, matt); rest(wood, matt);
    for (const [parts, look] of [[wood, { roughness: 0.75 }], [matt, { roughness: 0.45, metalness: 0.08, side: THREE.DoubleSide }]]) {
        const mesh = new THREE.Mesh(groundShade(bake(parts), 60, 0.68), kitMaterial({ flatShading: false, metalness: 0, ...look }));
        mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
    return { group, blades: null };
};
