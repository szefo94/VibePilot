/**
 * The tree house as it stands before the first bell: planks with the light coming between them, the trunk and its branch,
 * and what three children carried up a ladder over a summer. What moves in the mission is in treehouseModels.js; the solids
 * and the measures both follow are in treehouseMap.js.
 *
 *   buildTreehouse   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, canvasTexture, cloth, contactShadows, cushion, cyl, glows, groundShade, inside, noise, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { HALL, HUT, OPEN, TRUNK, WINDOWS } from './treehouseMap.js';

const TAU = Math.PI * 2, OAK = 0xa87442, PINE = 0xcf9f62, GREY = 0x9a8468, BARK = 0x6d5138, CREAM = 0xf3e8cf, RED = 0xcf4334, BLUE = 0x3d74b4, TEAL = 0x2f8a86, YELLOW = 0xecb430, DARK = 0x33302e, STEEL = 0xb3bcc3, BRASS = 0xd4a64e, ROPE = 0xcdb37c;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const LEAF = [[0, -19], [6, -11], [9, -1], [7, 9], [0, 20], [-7, 9], [-9, -1], [-6, -11]];
const TONES = ['#a97b4a', '#b98a55', '#9c6f43', '#c0935e', '#ad8252', '#8f6a45'];

/** Boards with nails, knots and gaps the evening shines through. */
const boards = (w, h, n, gap, seed) => canvasTexture(w, h, (ctx) => {
    const rnd = stream(seed); ctx.fillStyle = gap; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
        const y = i * h / n, b = h / n; let x = -rnd(0, w * 0.4);
        while (x < w) { const len = w * rnd(0.4, 0.7); ctx.fillStyle = TONES[Math.floor(rnd(0, 6))]; ctx.fillRect(x, y + rnd(0.6, 2.4), len - 2, b - rnd(1.6, 4)); ctx.strokeStyle = 'rgba(70,42,20,0.26)'; ctx.lineWidth = 1; for (let k = 0; k < 4; k++) { const yy = y + b * (0.2 + k * 0.2); ctx.beginPath(); ctx.moveTo(x + 4, yy); ctx.bezierCurveTo(x + len * 0.3, yy + rnd(-4, 4), x + len * 0.6, yy + rnd(-4, 4), x + len - 6, yy); ctx.stroke(); } if (rnd() > 0.5) { ctx.fillStyle = 'rgba(66,38,18,0.5)'; ctx.beginPath(); ctx.ellipse(x + rnd(20, len - 20), y + b / 2, rnd(3, 6), rnd(2, 4), 0, 0, TAU); ctx.fill(); } ctx.fillStyle = 'rgba(40,36,34,0.8)'; for (const nx of [x + 7, x + len - 9]) for (const ny of [y + b * 0.25, y + b * 0.75]) { ctx.beginPath(); ctx.arc(nx, ny, 1.6, 0, TAU); ctx.fill(); } x += len; }
    }
});
function shell(group, wood, matt, arena) {
    const { x: X, z: Z, h: H } = HALL;
    group.add(sheet(2 * X, 2 * Z, surface(boards(1024, 1024, 18, '#3a2818', 5), 0.85), 0, 0, 0));
    const wall = surface(boards(1024, 560, 13, '#ffd898', 11), 0.9); wall.emissive.set(0x1c130a);
    group.add(sheet(2 * X, H, wall, 0, H / 2, Z, { rx: 0, ry: Math.PI }), sheet(2 * X, H, wall, 0, H / 2, -Z, { rx: 0 }), sheet(2 * Z, H, wall, X, H / 2, 0, { rx: 0, ry: -Math.PI / 2 }), sheet(2 * Z, H, wall, -X, H / 2, 0, { rx: 0, ry: Math.PI / 2 }));
    const roof = surface(boards(1024, 1024, 15, '#ffcf88', 21), 1); roof.emissive.set(0x2a1c10); group.add(sheet(2 * X, 2 * Z, roof, 0, H, 0, { rx: Math.PI / 2 }));
    for (let x = -480; x <= 480; x += 240) wood.push(put(cushion(26, 34, 2 * Z, 4), OAK, x, H - 17, 0)); for (const x of [-X + 10, X - 10]) for (const z of [-Z + 10, Z - 10]) wood.push(put(cyl(17, 20, H, 12), GREY, x, H / 2, z)); for (const y of [205, 555]) for (const s of [-1, 1]) wood.push(put(cushion(2 * X, 20, 14, 3), OAK, 0, y, s * (Z - 7)), put(cushion(14, 20, 2 * Z, 3), OAK, s * (X - 7), y, 0));
    // The three windows: what is outside them (their shutters move: treehouseModels.js)
    WINDOWS.forEach(({ at, ry }, i) => {
        const rnd = stream(70 + i), view = canvasTexture(256, 216, (ctx, w, h) => {
            const g = ctx.createLinearGradient(0, 0, 0, h); [['#6fb0cf', '#f9d79a', '#f3a463'], ['#5f95c4', '#e9c9b0', '#e79c78'], ['#47719f', '#9d93b4', '#d79a93']][i].forEach((c, k) => g.addColorStop(k / 2.4, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
            if (!i) { const s = ctx.createRadialGradient(170, 120, 4, 170, 120, 70); s.addColorStop(0, '#fffbe0'); s.addColorStop(0.24, '#ffe9a0'); s.addColorStop(1, 'rgba(255,214,130,0)'); ctx.fillStyle = s; ctx.fillRect(0, 0, w, h); }
            for (let k = 0; k < 3; k++) { ctx.fillStyle = ['#8a9c86', '#64804f', '#4a6a3a'][k]; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * (0.68 + k * 0.1) - 14 * Math.sin(x * 0.018 * (k + 1) + i * 2 + k)); ctx.lineTo(w, h); ctx.fill(); }
            if (i === 1) { ctx.fillStyle = '#b5533c'; ctx.fillRect(60, 142, 34, 22); ctx.fillStyle = '#7a3527'; ctx.beginPath(); ctx.moveTo(54, 143); ctx.lineTo(77, 126); ctx.lineTo(100, 143); ctx.fill(); ctx.fillStyle = '#ffe9a0'; ctx.fillRect(68, 148, 7, 7); ctx.fillRect(80, 148, 7, 7); }
            for (let k = 0; k < 70; k++) { ctx.fillStyle = `hsl(${rnd(80, 112)}, ${rnd(30, 48)}%, ${rnd(24, 42)}%)`; ctx.save(); ctx.translate(k % 2 ? rnd(0, w) : k % 4 ? w - rnd(0, 34) : rnd(0, 34), k % 2 ? rnd(0, 34) : rnd(0, h)); ctx.rotate(rnd(0, 6)); ctx.beginPath(); ctx.ellipse(0, 0, rnd(7, 13), rnd(4, 6), 0, 0, TAU); ctx.fill(); ctx.restore(); }
        }), n = [Math.sin(ry), Math.cos(ry)];
        group.add(sheet(OPEN.w, OPEN.h, new THREE.MeshBasicMaterial({ map: view }), at[0] + n[0] * 2, at[1], at[2] + n[1] * 2, { rx: 0, ry }));
        const t = inside(wood, ...at, { ry }); for (const s of [-1, 1]) { t(cushion(18, OPEN.h + 34, 18, 3), CREAM, s * (OPEN.w / 2 + 7), 0, 8); t(cushion(OPEN.w + 50, 16, s < 0 ? 40 : 18, 3), CREAM, 0, s * (OPEN.h / 2 + 7), s < 0 ? 18 : 8); } t(cushion(2 * OPEN.w + 60, 9, 8, 2), DARK, OPEN.w / 2 + 10, OPEN.h / 2 + 22, 12); // the rail the shutter runs on
    });
    // The trunk, bark in ridges, with its roots of planks round it; a branch with leaves and the nest on it
    const bark = new THREE.Color(BARK), pale = new THREE.Color(0x927150), c = new THREE.Color(); matt.push(cloth(64, 26, (u, v) => { const a = -u * TAU, r = TRUNK.r - 5 + 9 * noise(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + v * 3) + 5 * Math.abs(Math.sin(a * 11 + 4 * noise(v * 6, 2))) + 26 * Math.max(0, 0.1 - v) * 4; return [TRUNK.x + Math.cos(a) * r, v * H, TRUNK.z + Math.sin(a) * r]; }, (u, v) => c.copy(bark).lerp(pale, Math.abs(Math.sin(u * TAU * 11 + 4 * noise(v * 6, 2)))).toArray()));
    matt.push(put(tube([[TRUNK.x + 30, 400, TRUNK.z + 30], [240, 420, 220], [340, 436, 322], [430, 474, 400], [500, 560, 470]], 21, 24, 10), BARK, 0, 0, 0), put(tube([[330, 436, 316], [400, 440, 280], [470, 470, 262]], 9, 14, 8), BARK, 0, 0, 0)); for (let i = 0; i < 150; i++) { const k = i / 150, a = i * 2.4; matt.push(put(profile(LEAF, 1.2), [0x5c8f3e, 0x74a84c, 0x4a7a38, 0xc99a3a][i % 9 === 8 ? 3 : i % 3], 400 + k * 110 + Math.cos(a) * 46, 500 + Math.sin(i * 1.7) * 44 + k * 46, 300 + k * 170 + Math.sin(a) * 46, { ry: a, rx: 1.1 + (i % 4) * 0.16, rz: (i % 5) * 0.3 })); }
    for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 40 + (i % 5) * 5; matt.push(put(cyl(2, 2, 62, 5), [0x8a6a42, 0xa88552, 0x6d5134][i % 3], HUT.nest[0] + Math.cos(a) * r, 450 + (i % 7) * 5, HUT.nest[2] + Math.sin(a) * r, { rz: Math.PI / 2, ry: a + 1.3 + (i % 3) * 0.2, order: 'YXZ' })); }
    group.add(glows([{ at: [WINDOWS[0].at[0] + 20, 380, 60], w: 520, h: 470, color: 0xffc070, k: 0.12, ry: Math.PI / 2 }]), contactShadows(arena.solids));
}
function things(group, wood, matt, shiny) {
    // The hatch: a hole with the garden far below, its lid leaning back; the winch by it
    const down = canvasTexture(128, 128, (ctx, w, h) => { const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 90); g.addColorStop(0, '#7f9c4e'); g.addColorStop(1, '#2c3a22'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); const r = stream(4); speckle(ctx, w, h, r, 500, ['rgba(220,230,150,0.2)', 'rgba(20,40,10,0.3)'], 1, 3); });
    const [hx, , hz] = HUT.hatch; group.add(sheet(168, 168, new THREE.MeshBasicMaterial({ map: down }), hx, 0.9, hz)); for (const s of [-1, 1]) wood.push(put(cushion(196, 12, 14, 3), OAK, hx, 6, hz + s * 90), put(cushion(14, 12, 196, 3), OAK, hx + s * 90, 6, hz)); for (let i = 0; i < 4; i++) wood.push(put(cushion(42, 150, 8, 3), i % 2 ? PINE : OAK, -250 + (i - 1.5) * 44, 76, -470, { rx: -0.05 })); for (const y of [36, 116]) wood.push(put(cushion(176, 16, 8, 3), GREY, -250, y, -461)); shiny.push(put(new THREE.TorusGeometry(10, 2.6, 8, 18), STEEL, -250, 140, -458));
    let t = inside(wood, ...HUT.winch); for (const s of [-1, 1]) { t(cushion(16, 196, 22, 4), OAK, s * 47, 98, 0); t(cushion(20, 12, 72, 4), OAK, s * 47, 6, 0); t(cushion(10, 90, 14, 3), GREY, s * 47, 46, 22, { rx: -0.5 }); } t(cushion(110, 14, 22, 4), OAK, 0, 192, 0);
    // The treasure shelf: three pegs, each with the outline of what belongs there
    wood.push(put(cushion(264, 12, 58, 3), PINE, HUT.shelf[0], HUT.shelf[1] - 6, -530), put(cushion(264, 104, 8, 3), CREAM, HUT.shelf[0], HUT.shelf[1] + 52, -553)); for (const s of [-1, 1]) wood.push(put(profile([[0, 0], [44, 0], [0, -44]], 8), OAK, HUT.shelf[0] + s * 100, HUT.shelf[1] - 12, -556, { ry: -Math.PI / 2 }));
    const label = canvasTexture(512, 192, (ctx, w, h) => { ctx.fillStyle = '#f3e8cf'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(60,50,46,0.75)'; ctx.lineWidth = 4; ctx.setLineDash([9, 7]); ctx.strokeRect(38, 92, 96, 34); ctx.strokeRect(134, 84, 26, 50); ctx.beginPath(); ctx.moveTo(256, 160); ctx.lineTo(256, 112); ctx.lineTo(228, 66); ctx.moveTo(256, 112); ctx.lineTo(284, 66); ctx.stroke(); ctx.beginPath(); ctx.arc(426, 110, 38, 0, TAU); ctx.moveTo(400, 74); ctx.arc(396, 72, 13, 0, TAU); ctx.moveTo(470, 72); ctx.arc(458, 72, 13, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#cf4334'; ctx.font = '700 34px "Comic Sans MS", "Chalkboard SE", cursive'; ctx.textAlign = 'center'; ctx.fillText('NASZE SKARBY', w / 2, 40); });
    group.add(sheet(256, 96, surface(label, 0.95), HUT.shelf[0], HUT.shelf[1] + 52, -548.4, { rx: 0 }));
    for (let i = 0; i < 2; i++) { t = inside(wood, -480 + i * 120, 0, -520); for (const y of [16, 58, 102]) t(cushion(108, 26, 6, 2), i ? PINE : GREY, 0, y, 35); for (const s of [-1, 1]) for (const y of [16, 58, 102]) t(cushion(6, 26, 70, 2), PINE, s * 53, y, 0); t(cushion(110, 6, 74, 2), OAK, 0, 127, 0); }
    // Table on its crate: jam, cake, a cup, cards; stumps to sit on
    t = inside(wood, -330, 0, 230, { ry: 0 }); for (let i = 0; i < 4; i++) t(cushion(230, 14, 36, 3), i % 2 ? PINE : OAK, 0, 121, -56 + i * 37.4); for (const y of [20, 56, 92]) for (const s of [-1, 1]) { t(cushion(150, 26, 6, 2), GREY, 0, y, s * 48); t(cushion(6, 26, 98, 2), GREY, s * 73, y, 0); } for (const [x, z] of [[-470, 90], [-170, 330]]) { matt.push(put(lathe([[0, 0], [47, 0], [43, 20], [42, 80], [0, 84]], 22), BARK, x, 0, z), put(cyl(40, 40, 3, 26), 0xd9b27a, x, 84, z)); for (const r of [12, 22, 31]) matt.push(put(new THREE.TorusGeometry(r, 1, 4, 26), 0xa87c4a, x, 85.6, z, { rx: Math.PI / 2 })); }
    shiny.push(put(cyl(23, 23, 44, 26), 0xb3203a, -390, 150, 250), put(cyl(21, 21, 10, 24), CREAM, -390, 176, 250), put(cyl(23.4, 23.4, 18, 26), CREAM, -390, 148, 250)); matt.push(put(profile([[-34, -26], [34, -26], [0, 34]], 30, 2), 0xe9b766, -290, 144, 220, { rx: Math.PI / 2, ry: 0 }), put(cushion(60, 7, 6, 2), RED, -290, 146, 243)); shiny.push(put(cyl(11, 9, 26, 18), TEAL, -250, 141, 280)); for (let i = 0; i < 5; i++) matt.push(put(cushion(18, 1.2, 26, 0.5), i % 2 ? CREAM : BLUE, -340 + i * 9, 129 + i * 0.5, 190, { ry: i * 0.3 - 0.6 }));
    // The bed: a mattress with a quilt, pillow, a bear left behind; comics; the chest; ball, telescope, kite
    matt.push(put(cushion(286, 54, 196, 20, 4), 0xe9dcc0, 430, 29, 430)); const quilt = [[0.62, 0.1, 0.08], [0.86, 0.6, 0.12], [0.1, 0.34, 0.36], [0.84, 0.78, 0.66]]; matt.push(cloth(40, 26, (u, v) => [290 + u * 200, 60 + 4 * noise(u * 9, v * 7) - 40 * Math.max(0, Math.abs(v - 0.5) - 0.42) * 12, 326 + v * 208], (u, v) => quilt[(Math.floor(u * 6) + Math.floor(v * 5) * 3) % 4])); matt.push(put(cushion(76, 36, 146, 16, 5), CREAM, 520, 80, 440, { rz: 0.1 }));
    for (let i = 0; i < 9; i++) matt.push(put(cushion(96 + (i % 3) * 8, 7, 74, 1.4), [RED, YELLOW, BLUE, CREAM, TEAL][i % 5], 330 + (i % 2) * 6, 4 + i * 7.6, -470, { ry: (i % 4) * 0.12 - 0.2 }));
    t = inside(wood, 480, 0, -430, { ry: -0.12 }); t(cushion(156, 76, 104, 5), 0x7d5434, 0, 39, 0); t(cyl(52, 52, 156, 26), 0x8d6140, 0, 74, 0, { rz: Math.PI / 2, sx: 0.8 }); for (const x of [-60, 0, 60]) { t(cushion(12, 80, 108, 3), DARK, x, 39, 0); t(new THREE.TorusGeometry(53, 3.4, 8, 28, Math.PI), DARK, x, 74, 0, { ry: Math.PI / 2, sy: 0.8 }); } t(cushion(22, 26, 8, 3), BRASS, 0, 66, 54);
    for (let k = 0; k < 12; k++) shiny.push(put(new THREE.SphereGeometry(55, 6, 16, k / 12 * TAU, TAU / 12), k % 2 ? CREAM : k % 4 ? RED : BLUE, -480, 55, 460, { rz: 0.4 }));
    t = inside(shiny, 440, 0, 60); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4; wood.push(put(tube([[440 + Math.cos(a) * 62, 0, 60 + Math.sin(a) * 62], [440, 206, 60]], 5.4, 4, 8), OAK, 0, 0, 0)); } t(cyl(10, 10, 20, 16), BRASS, 0, 206, 0); t(cyl(17, 13, 96, 24), 0x6a3a2a, 20, 228, 0, { rz: -Math.PI / 2 }); t(cyl(11, 11, 50, 20), BRASS, -46, 228, 0, { rz: Math.PI / 2 }); t(cyl(18.5, 18.5, 9, 24), BRASS, 66, 228, 0, { rz: Math.PI / 2 }); t(cyl(15, 15, 2, 24), 0x9fd0e6, 71.5, 228, 0, { rz: Math.PI / 2 });
    t = inside(matt, 120, 430, 548, { ry: Math.PI, rz: 0.2 }); t(profile([[0, 96], [70, 10], [0, 10]], 3), RED, 0, 0, 0); t(profile([[0, 96], [-70, 10], [0, 10]], 3), YELLOW, 0, 0, 0); t(profile([[0, 10], [70, 10], [0, -96]], 3), BLUE, 0, 0, 0); t(profile([[0, 10], [-70, 10], [0, -96]], 3), TEAL, 0, 0, 0); for (let i = 0; i < 5; i++) t(cushion(22, 9, 3, 1), i % 2 ? RED : YELLOW, Math.sin(i) * 8, -112 - i * 20, 0, { rz: i });
    // Bunting under the roof, a paper lantern, the map of the garden, a flag of the club, the swing's rope coil
    const flags = (a, b, n) => { const at = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - 46 * Math.sin(k * Math.PI), a[2] + (b[2] - a[2]) * k], ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); matt.push(put(tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 1.5, 24, 5), ROPE, 0, 0, 0)); for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); matt.push(put(profile([[-14, 0], [14, 0], [0, -32]], 1.6), [RED, YELLOW, TEAL, CREAM, BLUE][i % 5], ...p, { ry })); } };
    flags([-560, 610, -200], [-120, 606, 540], 15); flags([560, 610, -300], [-60, 600, -540], 13);
    const plan = canvasTexture(384, 288, (ctx, w, h) => { ctx.fillStyle = '#ead7a8'; ctx.fillRect(0, 0, w, h); const r = stream(8); speckle(ctx, w, h, r, 300, ['rgba(140,100,50,0.12)'], 2, 9); ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 4; ctx.strokeRect(12, 12, w - 24, h - 24); ctx.fillStyle = '#79a05a'; for (const [x, y] of [[70, 80], [110, 60], [300, 90], [320, 200]]) { ctx.beginPath(); ctx.arc(x, y, 20, 0, TAU); ctx.fill(); } ctx.fillStyle = '#6fa9c4'; ctx.beginPath(); ctx.ellipse(90, 210, 46, 24, 0.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#b5533c'; ctx.fillRect(190, 60, 52, 34); ctx.strokeStyle = '#cf4334'; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(110, 100); ctx.bezierCurveTo(170, 180, 220, 120, 270, 220); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(258, 208); ctx.lineTo(284, 234); ctx.moveTo(284, 208); ctx.lineTo(258, 234); ctx.stroke(); });
    group.add(sheet(200, 150, surface(plan, 0.95), 270, 380, -HALL.z + 4, { rx: 0 })); for (const s of [-1, 1]) shiny.push(put(ball(5), RED, 270 + s * 92, 446, -HALL.z + 7));
    for (let i = 0; i < 6; i++) matt.push(put(new THREE.TorusGeometry(40 - (i % 2) * 5, 5, 8, 28), ROPE, -HALL.x + 12 + i * 5, 330, -430, { ry: Math.PI / 2, sy: 1.2 })); shiny.push(put(cyl(4, 4, 40, 10), DARK, -HALL.x + 20, 378, -430, { rz: Math.PI / 2 }));
    matt.push(put(cyl(1.4, 1.4, 90, 6), DARK, -280, 590, 90), put(lathe([[8, -40], [30, -30], [40, 0], [30, 30], [8, 40]], 22), 0xffe2a0, -280, 512, 90)); for (const y of [-24, -8, 8, 24]) matt.push(put(new THREE.TorusGeometry(Math.sqrt(1600 - y * y) * 0.98, 1.2, 5, 26), RED, -280, 512 + y, 90, { rx: Math.PI / 2 }));
}

export const buildTreehouse = arena => {
    const group = new THREE.Group(), wood = [], matt = [], shiny = [];
    group.name = 'toybox:treehouse';
    shell(group, wood, matt, arena); things(group, wood, matt, shiny);
    for (const [parts, look] of [[wood, { roughness: 0.8 }], [matt, { roughness: 0.92, side: THREE.DoubleSide }], [shiny, { roughness: 0.32, metalness: 0.08 }]]) {
        const mesh = new THREE.Mesh(groundShade(bake(parts), 60, 0.7), kitMaterial({ flatShading: false, metalness: 0, ...look }));
        mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
    return { group, blades: null };
};
