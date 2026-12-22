/**
 * The attic as it stands in the storm: boards, rafters, chimney and everything the family could not throw away. What moves
 * or is switched on in the mission is in atticModels.js; the solids and the measures both follow are in atticMap.js. Every
 * material is lit by atticLight.js, so the room is as dark as its lamps are.
 *
 *   buildAttic   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, cloth, contactShadows, cushion, cyl, groundShade, inside, noise, put, sheet, speckle, star, stream, surface, tube } from '../../world/roomKit.js';
import { ATTIC, BEAMS, HALF, OPENING, RIDGE } from './atticMap.js';
import { dress } from './atticLight.js';

const TAU = Math.PI * 2, OAK = 0x9a6b40, DARK = 0x5a3d26, BRASS = 0xd9ae5a, IRON = 0x40454e, CREAM = 0xf0e2c4, RED = 0xb8402f, TEAL = 0x3f8a86, LEATHER = 0x7a4a2c;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- Boards: floor, roof, gables ---
function shell(group, wood, arena) {
    const rnd = stream(23), W = HALF.x * 2, D = HALF.z * 2;
    const planks = (hue, light, rows, gap) => (ctx, w, h) => {
        const t = h / rows;
        for (let j = 0; j < rows; j++) {
            let x = -rnd(0, w * 0.5);
            while (x < w) {
                const len = rnd(w * 0.35, w * 0.7), l = rnd(light - 5, light + 5);
                ctx.fillStyle = `hsl(${hue + rnd(-4, 4)}, 26%, ${l}%)`; ctx.fillRect(x, j * t, len, t);
                for (let k = 0; k < 9; k++) { ctx.strokeStyle = `hsla(${hue - 6}, 40%, ${l * 0.6}%, 0.35)`; ctx.lineWidth = rnd(0.6, 2); const y = j * t + rnd(3, t - 3); ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + len * 0.3, y + rnd(-5, 5), x + len * 0.7, y + rnd(-5, 5), x + len, y); ctx.stroke(); }
                if (rnd() < 0.6) { const kx = x + rnd(20, len - 20), ky = j * t + t * rnd(0.3, 0.7); ctx.fillStyle = `hsl(${hue - 8}, 40%, ${l * 0.45}%)`; ctx.beginPath(); ctx.ellipse(kx, ky, rnd(4, 8), rnd(3, 5), 0, 0, TAU); ctx.fill(); }
                ctx.fillStyle = gap; ctx.fillRect(x + len - 2, j * t, 3, t); ctx.fillStyle = 'rgba(20,14,10,0.8)'; for (const y of [0.25, 0.75]) { ctx.beginPath(); ctx.arc(x + len - 9, j * t + t * y, 2, 0, TAU); ctx.arc(x + 8, j * t + t * y, 2, 0, TAU); ctx.fill(); }
                x += len;
            }
            ctx.fillStyle = gap; ctx.fillRect(0, j * t - 2, w, 4);
        }
        speckle(ctx, w, h, rnd, 1400, ['rgba(255,240,210,0.07)', 'rgba(0,0,0,0.12)'], 1, 5);
    };
    const floor = canvasTexture(1024, 1024, planks(30, 62, 10, 'rgba(18,12,8,0.9)'), [2, 1.5]), roof = canvasTexture(1024, 1024, planks(28, 50, 9, 'rgba(8,6,6,0.95)'), [2, 1]);
    group.add(sheet(W, D, surface(floor, 0.75), 0, 0, 0));
    const slope = HALF.z * Math.SQRT2, boards = surface(roof, 0.95);
    group.add(sheet(W, slope, boards, 0, RIDGE - HALF.z / 2, -HALF.z / 2, { rx: Math.PI / 2 - Math.PI / 4 }));
    // The slope at +z has the skylight's opening in it: four sheets round a hole, their boards running through; a lining as deep as the roof, and a frame
    const [sx, sy, sz] = ATTIC.skylight, mid = HALF.z / 2, up = (mid - sz) * Math.SQRT2, X0 = sx - OPENING.x, X1 = sx + OPENING.x, Y0 = up - OPENING.slope, Y1 = up + OPENING.slope; // (`up`: the opening's middle, along the slope from the sheet's)
    for (const [x0, x1, y0, y1] of [[-W / 2, X0, -slope / 2, slope / 2], [X1, W / 2, -slope / 2, slope / 2], [X0, X1, -slope / 2, Y0], [X0, X1, Y1, slope / 2]]) {
        const m = sheet(x1 - x0, y1 - y0, boards, 0, RIDGE - mid, mid, { rx: Math.PI / 2 + Math.PI / 4 }), uv = m.geometry.attributes.uv; m.geometry.translate((x0 + x1) / 2, -(y0 + y1) / 2, 0); // (seen from below the sheet's own y runs down the slope)
        for (let i = 0; i < uv.count; i++) uv.setXY(i, m.geometry.attributes.position.getX(i) / W + 0.5, m.geometry.attributes.position.getY(i) / slope + 0.5);
        group.add(m);
    }
    const trim = (w, h, d, c, u, v, out) => wood.push(put(cushion(w, h, d, 2), c, sx + u, sy + (v + out) * Math.SQRT1_2, sz + (out - v) * Math.SQRT1_2, { rx: -Math.PI / 4 }));
    for (const s of [-1, 1]) { trim(8, 2 * OPENING.slope + 16, 46, OAK, s * (OPENING.x + 4), 0, 20); trim(2 * OPENING.x + 16, 8, 46, OAK, 0, s * (OPENING.slope + 4), 20); trim(20, 2 * OPENING.slope + 44, 9, CREAM, s * (OPENING.x + 12), 0, -4); trim(2 * OPENING.x + 44, 20, 9, CREAM, 0, s * (OPENING.slope + 12), -4); }
    // Gables: upright boards as a five-cornered sheet; the low walls under the eaves
    const gable = canvasTexture(1024, 1024, planks(30, 54, 11, 'rgba(12,9,8,0.9)')), low = RIDGE - HALF.z;
    for (const s of [-1, 1]) {
        const g = new THREE.ShapeGeometry(new THREE.Shape([[-HALF.z, 0], [HALF.z, 0], [HALF.z, low], [0, RIDGE], [-HALF.z, low]].map(q => new THREE.Vector2(...q)))), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) / 700, uv.getX(i) / 700); gable.wrapS = gable.wrapT = THREE.RepeatWrapping;
        const m = new THREE.Mesh(g, surface(gable, 0.95)); m.position.set(s * HALF.x, arena.floor, 0); m.rotation.y = -s * Math.PI / 2; group.add(m);
        group.add(sheet(W, low, surface(gable, 0.95), 0, low / 2, s * HALF.z, { rx: 0, ry: s > 0 ? Math.PI : 0 }));
    }
    // Rafters, purlins, ridge, collar beams with their pegs and braces
    for (let x = -640; x <= 640; x += 160) for (const s of [-1, 1]) if (!(s > 0 && Math.abs(x - ATTIC.skylight[0]) < 105)) wood.push(put(block(18, slope, 26), OAK, x, RIDGE - HALF.z / 2 - 9, s * (HALF.z / 2 - 9), { rx: -s * Math.PI / 4 }));
    for (const s of [-1, 1]) { wood.push(put(block(W, 20, 20), DARK, 0, low - 4, s * (HALF.z - 12))); wood.push(put(block(18, 160, 26), OAK, 20, 598, s * 60, { rx: -s * Math.PI / 4 })); }
    wood.push(put(block(W, 34, 18), DARK, 0, RIDGE - 24, 0));
    for (const x of BEAMS) { wood.push(put(block(20, 24, 452), OAK, x, 442, 0), put(block(12, 206, 14), OAK, x, 550, 0)); for (const s of [-1, 1]) { wood.push(put(block(11, 100, 12), DARK, x, 486, s * 44, { rx: s * 0.7 })); for (const k of [0, 1]) wood.push(put(cyl(3, 3, 26, 8), CREAM, x, 446 - k * 9, s * (196 + k * 8), { rz: Math.PI / 2 })); } }
    // Cobwebs in the corners
    const web = canvasTexture(256, 256, (ctx, w) => { ctx.strokeStyle = 'rgba(235,240,250,0.75)'; ctx.lineWidth = 1.3; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * w, Math.sin(a) * w); ctx.stroke(); } for (let r = 30; r < w; r += 26) { ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2, k = i * 2 + 1, b = (k / 12) * Math.PI / 2; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); if (i < 6) ctx.lineTo(Math.cos(b) * r * 0.9, Math.sin(b) * r * 0.9); } ctx.stroke(); } });
    const webs = new THREE.MeshStandardMaterial({ map: web, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1 });
    for (const [x, y, z, ry, s] of [[-630, 430, -165, 0.8, 130], [640, 440, 150, -2.2, 120], [-250, 470, -36, 2.4, 80], [560, 400, -190, 2.8, 90]]) { const m = sheet(s, s, webs, x, y, z, { rx: 0, ry }); group.add(m); }
    group.add(contactShadows(arena.solids.filter(s => s.plan !== false)));
}

/** Bricks laid one by one, the mortar behind them. */
function chimney(matt) {
    const rnd = stream(5), x = -310, z = -70; matt.push(put(block(112, 660, 112), 0x8d857a, x, 330, z));
    for (let j = 0; j < 32; j++) for (let f = 0; f < 4; f++) for (let i = 0; i < 3; i++) {
        const u = -40 + i * 40 + (j % 2 ? 10 : -10), a = f * Math.PI / 2, w = Math.min(37, 60 - Math.abs(u) + 18); if (rnd() < 0.02) continue;
        const c = new THREE.Color().setHSL(0.03 + rnd(-0.01, 0.015), 0.42, rnd(0.3, 0.42)), out = 57 + rnd(-0.8, 1.6);
        matt.push(put(new THREE.BoxGeometry(w, 17, 6), c, x + Math.cos(a) * u + Math.sin(a) * out, 10 + j * 20, z - Math.sin(a) * u + Math.cos(a) * out, { ry: a }));
    }
    const at = inside(matt, x + 61, 120, z, { ry: Math.PI / 2 }); at(cyl(26, 26, 6, 24), IRON, 0, 0, 0, { rx: Math.PI / 2 }); at(new THREE.TorusGeometry(26, 3, 8, 24), BRASS, 0, 0, 3); at(cushion(22, 5, 5, 2), BRASS, 0, 0, 6); // the soot door
}

function trunk(wood, matt) {
    const at = inside(wood, -560, 0, 170, { ry: Math.PI / 2 }), m = inside(matt, -560, 0, 170, { ry: Math.PI / 2 });
    at(cushion(270, 108, 138, 6), LEATHER, 0, 56, 0); m(profile(Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI) * 70, Math.sin(i / 12 * Math.PI) * 58]), 268, 2), 0x8a5834, 0, 114, 0, { ry: Math.PI / 2 });
    for (const x of [-100, -34, 34, 100]) { at(cushion(15, 112, 144, 3), OAK, x, 56, 0); for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI; at(cushion(15, 5, 20, 2), OAK, x, 114 + Math.sin(a) * 60, Math.cos(a) * 72, { rx: a - Math.PI / 2 }); } }
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) for (const y of [10, 102]) { m(cushion(22, 22, 22, 5), BRASS, sx * 126, y, sz * 60); m(ball(3, 8), 0xf3d48c, sx * 126, y, sz * 72); }
    m(cushion(34, 40, 8, 3), BRASS, 0, 104, 72); m(cyl(4, 4, 6, 10), IRON, 0, 98, 77, { rx: Math.PI / 2 }); for (const s of [-1, 1]) m(tube([[s * 136, 80, -26], [s * 148, 62, -18], [s * 148, 62, 18], [s * 136, 80, 26]], 5, 14), DARK);
    for (const [x, y, c, r] of [[-66, 60, TEAL, 0.1], [66, 44, 0xd9a93a, -0.2], [62, 78, RED, 0.12]]) m(cushion(46, 28, 2, 1), c, x, y, 71, { rz: r }); // stickers of old journeys
}
function wardrobe(wood, matt) {
    const at = inside(wood, -640, 0, -170, { ry: Math.PI / 2 }), m = inside(matt, -640, 0, -170, { ry: Math.PI / 2 });
    at(block(164, 296, 100), DARK, 0, 166, 0); at(cushion(178, 16, 116, 4), OAK, 0, 318, 0); at(cushion(174, 18, 112, 4), OAK, 0, 12, 0);
    for (const s of [-1, 1]) { at(cushion(76, 272, 8, 3), OAK, s * 40, 168, 52); for (const y of [104, 236]) { at(cushion(54, 110, 6, 3), DARK, s * 40, y, 55); at(cushion(42, 98, 6, 3), 0xa97a4c, s * 40, y, 57); } m(ball(5), BRASS, s * 8, 168, 60); m(tube([[s * 8, 160, 58], [s * 8, 150, 62], [s * 8, 142, 58]], 1.6, 8), BRASS); }
    at(profile([[-60, 0], [-40, 18], [0, 30], [40, 18], [60, 0]], 8, 2), OAK, 0, 322, 40); m(cushion(60, 46, 4, 2), 0xd7d0c0, -46, 206, 62, { rz: 0.06 });
}
function gramophone(wood, matt) {
    const at = inside(wood, -480, 0, -370, { ry: 0.3 }), m = inside(matt, -480, 0, -370, { ry: 0.3 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) at(lathe([[0, 0], [5, 0], [7, 14], [4, 26], [7, 60], [5, 76]], 12), DARK, a * 38, 0, b * 34); at(cushion(98, 8, 88, 3), OAK, 0, 78, 0); at(cushion(74, 30, 66, 4), LEATHER, 0, 97, 0);
    m(cyl(28, 28, 4, 32), 0x15161a, 0, 114, 0); m(cyl(9, 9, 4.6, 20), RED, 0, 114, 0); m(tube([[30, 112, -26], [30, 128, -26], [26, 134, -12], [14, 120, 4]], 3, 16), BRASS); m(tube([[36, 98, 10], [50, 98, 10], [52, 84, 10], [62, 84, 10]], 2.4, 12), IRON);
    m(tube([[24, 132, -26], [10, 160, -34], [-6, 176, -20]], 6, 16, 10), BRASS); const horn = lathe([[6, 0], [9, 20], [18, 42], [34, 58], [54, 66]], 8); m(horn, BRASS, -6, 174, -22, { rx: 0.9, rz: 0.3 });
}
/** The standing lamp's foot, the dress form, the horse, the clock. */
function standing(wood, matt) {
    const [lx, , lz] = ATTIC.lamps[1].at; matt.push(put(lathe([[0, 0], [34, 0], [36, 6], [22, 12], [8, 18], [5, 40], [8, 60], [4, 70], [4, 160], [8, 170], [4, 180], [4, 236]], 24), BRASS, lx, 0, lz));
    const f = inside(matt, 210, 0, -260, { ry: 0.5 }); for (let i = 0; i < 3; i++) f(tube([[0, 24, 0], [Math.cos(i * 2.1) * 26, 16, Math.sin(i * 2.1) * 26], [Math.cos(i * 2.1) * 42, 3, Math.sin(i * 2.1) * 42]], 5, 10), DARK); f(cyl(5, 5, 120, 12), DARK, 0, 74, 0);
    f(lathe([[0, 126], [38, 126], [43, 140], [38, 172], [27, 196], [34, 222], [38, 246], [30, 268], [13, 280], [11, 294], [0, 296]], 32), 0xb98a72, 0, 0, 0, { sz: 0.76 }); f(ball(9), DARK, 0, 302, 0); f(tube([[-34, 256, 6], [-16, 236, 28], [0, 220, 30]], 2, 12), 0xf2cf3a); f(tube([[34, 256, 6], [16, 236, 28], [4, 206, 26], [6, 176, 30]], 2, 14), 0xf2cf3a); // a tape measure round its neck
    for (let i = 0; i < 9; i++) { const a = -1 + i * 0.25; f(ball(2.2, 6), [RED, TEAL, CREAM][i % 3], Math.sin(a) * 36, 238 + (i % 3) * 5, Math.cos(a) * 28); }
    const h = inside(wood, 270, 0, 260, { ry: 2.7 }), m = inside(matt, 270, 0, 260, { ry: 2.7 });
    for (const s of [-1, 1]) { h(tube([[s * 26, 26, -98], [s * 26, 9, -50], [s * 26, 6, 0], [s * 26, 9, 50], [s * 26, 26, 98]], 6, 24), RED); for (const z of [-46, 44]) h(tube([[s * 18, 74, z * 0.8], [s * 23, 40, z * 1.1], [s * 26, 12, z * 1.2]], 8, 10, 8), CREAM); } for (const z of [-40, 40]) h(cushion(56, 8, 12, 3), RED, 0, 14, z);
    h(ball(30, 18), CREAM, 0, 92, 0, { sz: 1.85, sy: 0.95 }); h(tube([[0, 104, 36], [0, 134, 56], [0, 158, 66]], 17, 12, 12), CREAM); h(ball(16, 14), CREAM, 0, 160, 78, { sz: 1.7, rx: 0.5 }); h(ball(10, 12), 0xd9b38c, 0, 146, 98);
    for (const s of [-1, 1]) { m(new THREE.ConeGeometry(5, 15, 8), CREAM, s * 8, 180, 64); m(ball(3), 0x15171a, s * 13, 164, 82); m(tube([[s * 12, 150, 92], [s * 17, 126, 60], [s * 12, 118, 30]], 1.8, 10), RED); }
    for (let i = 0; i < 12; i++) m(cushion(7, 24, 12, 3), DARK, 0, 176 - i * 6, 58 - i * 3.6, { rx: -0.6 - i * 0.05, rz: i % 2 ? 0.25 : -0.25 }); for (let i = 0; i < 6; i++) m(tube([[0, 100, -52], [i * 3 - 7, 92, -72], [i * 4 - 10, 50, -78]], 3, 10), DARK); m(cushion(50, 12, 46, 5, 3), RED, 0, 120, -4); m(cushion(62, 26, 34, 4), TEAL, 0, 104, -4);
    const c = inside(wood, 652, 0, 90, { ry: -Math.PI / 2 }), k = inside(matt, 652, 0, 90, { ry: -Math.PI / 2 });
    c(cushion(84, 90, 76, 4), DARK, 0, 45, 0); c(block(62, 180, 60), OAK, 0, 176, 0); c(cushion(86, 100, 76, 4), DARK, 0, 316, 0); c(profile([[-46, 0], [-34, 14], [-10, 22], [0, 12], [10, 22], [34, 14], [46, 0]], 70, 2), OAK, 0, 366, 0); c(cushion(66, 60, 4, 2), 0xa97a4c, 0, 46, 38);
    k(cushion(44, 150, 3, 1), 0x1c2430, 0, 176, 31); k(cyl(36, 36, 4, 36), CREAM, 0, 318, 39, { rx: Math.PI / 2 }); k(new THREE.TorusGeometry(36, 3, 8, 36), BRASS, 0, 318, 41); for (let i = 0; i < 12; i++) k(cushion(3, i % 3 ? 6 : 10, 2, 1), 0x15171a, Math.sin(i * TAU / 12) * 29, 318 + Math.cos(i * TAU / 12) * 29, 42, { rz: -i * TAU / 12 });
    k(cushion(3.6, 26, 2, 1), 0x15171a, 0, 330, 43); k(cushion(4, 18, 2, 1), 0x15171a, -7, 322, 43, { rz: 1.1 }); k(cyl(1.6, 1.6, 100, 6), BRASS, 5, 190, 34, { rz: 0.09 }); k(cyl(15, 15, 4, 24), BRASS, 10, 138, 35, { rx: Math.PI / 2 }); for (const s of [-1, 1]) k(cyl(5, 5, 30, 12), BRASS, s * 13, 206 - s * 12, 34);
}
/** What came up here in boxes, and what was laid on top. */
function boxes(wood, matt) {
    const carton = (x, y, z, w, h, d, ry, tape) => { const at = inside(matt, x, y, z, { ry }); at(cushion(w, h, d, 2), 0xb58a58, 0, h / 2, 0); at(cushion(w + 1, h * 0.99, 15, 1), tape, 0, h / 2, 0); at(cushion(30, 22, 2, 1), CREAM, w * 0.24, h * 0.62, d / 2); at(cushion(20, 3, 2.6, 1), 0x2a2d33, w * 0.24, h * 0.66, d / 2); return at; };
    carton(580, 0, 230, 164, 120, 164, 0.03, 0xd9c08a); const open = carton(590, 120, 236, 106, 76, 108, -0.1, 0xd9c08a); for (const s of [-1, 1]) open(cushion(50, 3, 106, 1), 0xc79a66, s * 66, 84, 0, { rz: s * 0.6 }); open(ball(26, 16), 0x9a6a44, 0, 84, 0); for (const s of [-1, 1]) { open(ball(9), 0x9a6a44, s * 18, 106, 0); open(ball(2.6), 0x15171a, s * 8, 90, 24); } open(ball(9), 0xd9b38c, 0, 80, 23); open(ball(3), 0x15171a, 0, 83, 31); // a bear looks out
    carton(430, 0, 340, 124, 96, 114, 0.05, RED);
    // Christmas: a crate of baubles, a star, tangled lights
    const b = inside(wood, -300, 0, 380); for (const y of [12, 34, 56]) for (const s of [-1, 1]) { b(block(118, 17, 5), OAK, 0, y, s * 42); b(block(5, 17, 86), OAK, s * 58, y, 0); }
    [[RED, -34, 18], [0xe0b43a, -4, 21], [TEAL, 30, 18], [0x6b4a9a, -20, 15], [RED, 14, 16], [CREAM, 42, 13]].forEach(([c, x, r], i) => { const z = i % 2 ? 16 : -14; matt.push(put(ball(r, 20), c, -300 + x, 60 + (i % 3) * 4, 380 + z), put(cyl(4, 4, 5, 10), BRASS, -300 + x, 60 + (i % 3) * 4 + r, 380 + z)); });
    const s5 = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 13 : 32; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); })); matt.push(put(new THREE.ExtrudeGeometry(s5, { depth: 6, bevelEnabled: true, bevelSize: 2, bevelThickness: 3, bevelSegments: 1 }), 0xf0c23a, -250, 94, 372, { rz: 0.3, ry: -0.6 }));
    // Suitcases, books, a globe on them
    const cases = [[170, 34, 88, LEATHER, 0], [150, 32, 80, TEAL, 0.08], [124, 28, 70, RED, -0.12]]; let y = 0; for (const [w, h, d, c, ry] of cases) { const at = inside(matt, 130, y, -400, { ry }); at(cushion(w, h, d, 8), c, 0, h / 2, 0); at(cushion(w + 1, 3, d + 1, 1), BRASS, 0, h * 0.6, 0); for (const s of [-1, 1]) { at(cushion(9, h + 1, d + 2, 2), DARK, s * w * 0.3, h / 2, 0); at(cushion(9, 8, 4, 2), BRASS, s * w * 0.3, h * 0.6, d / 2 + 1); } at(tube([[-13, h / 2, d / 2], [-10, h / 2 - 2, d / 2 + 9], [10, h / 2 - 2, d / 2 + 9], [13, h / 2, d / 2]], 3, 10), DARK); y += h; }
    let by = 0; for (const [w, h, d, c, ry] of [[80, 16, 58, RED, 0.1], [74, 12, 54, TEAL, -0.12], [78, 18, 60, 0x3a4f7a, 0.2], [66, 11, 48, 0x6a7a3a, -0.3], [58, 14, 44, LEATHER, 0.4]]) { const at = inside(matt, 340, by, -90, { ry }); at(cushion(w, h, d, 2), c, 0, h / 2, 0); at(cushion(w - 2, h - 5, d - 2, 1), CREAM, 2.4, h / 2, 1.6); by += h; }
    // Umbrellas in their stand, one of them missing; the bird's cage on its chain
    const u = inside(matt, 40, 0, -110); u(lathe([[0, 4], [26, 4], [28, 0], [31, 4], [27, 40], [31, 88], [35, 92], [31, 94], [24, 40], [0, 10]], 28), TEAL); for (const [a, l, c] of [[0.6, 0.1, RED], [2.6, 0.14, 0xd9a93a]]) { u(cyl(8, 3, 84, 10), c, Math.cos(a) * 14, 66, Math.sin(a) * 14, { rz: -Math.cos(a) * l * 2, rx: Math.sin(a) * l * 2 }); u(tube([[Math.cos(a) * 20, 104, Math.sin(a) * 20], [Math.cos(a) * 22, 122, Math.sin(a) * 22], [Math.cos(a) * 34, 126, Math.sin(a) * 34], [Math.cos(a) * 38, 114, Math.sin(a) * 38]], 3.4, 14), OAK); }
    const c = inside(matt, 240, 280, -110); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; c(tube([[Math.cos(a) * 40, 4, Math.sin(a) * 40], [Math.cos(a) * 40, 60, Math.sin(a) * 40], [Math.cos(a) * 26, 92, Math.sin(a) * 26], [0, 104, 0]], 1.1, 14, 4), BRASS); } c(cyl(42, 42, 6, 28), BRASS, 0, 3, 0); c(new THREE.TorusGeometry(40, 1.6, 6, 28), BRASS, 0, 60, 0, { rx: Math.PI / 2 }); c(cyl(1.4, 1.4, 56, 6), IRON, 0, 132, 0); c(cyl(1.6, 1.6, 50, 6), OAK, 0, 36, 0, { rz: Math.PI / 2 });
}
/** The armchair under a dust sheet, a washing line, a rug, frames leaning on the wall. */
function soft(group, fabric, wood, matt) {
    const x = -120, z = 270, white = new THREE.Color(0xcfc9bb), k = new THREE.Color();
    const top = (a, b) => { const back = b > 0.35 ? 176 : 0, arm = Math.abs(a) > 0.62 ? 112 : 0; return Math.max(76, back, arm); };
    fabric.push(cloth(44, 40, (u, v) => { const a = (u - 0.5) * 2.7, b = (v - 0.5) * 2.7, ca = Math.max(-1, Math.min(1, a)), cb = Math.max(-1, Math.min(1, b)), drop = Math.max(Math.abs(a) - 1, Math.abs(b) - 1, 0), h = (top(ca - 0.08, cb) + top(ca + 0.08, cb) + top(ca, cb - 0.08) + top(ca, cb + 0.08)) / 4, y = Math.max(3, h - drop * 330), fold = drop * 34 * Math.sin((Math.abs(a) > Math.abs(b) ? b : a) * 11); return [x + ca * 86 + Math.sign(a) * Math.max(0, drop) * 26 + (Math.abs(b) > Math.abs(a) ? 0 : fold * 0.5), y + noise(u * 9, v * 9) * 5, z + cb * 76 + Math.sign(b) * drop * 24 + (Math.abs(b) > Math.abs(a) ? fold * 0.5 : 0)]; },
        (u, v) => k.copy(white).multiplyScalar(0.72 + 0.28 * noise(u * 14, v * 14)).toArray()));
    const line = (x0, y, zz, w, h, c, band) => { const col = new THREE.Color(c), b = new THREE.Color(band); fabric.push(cloth(18, 14, (u, v) => [x0 + (u - 0.5) * w, y - v * h - Math.sin(u * Math.PI) * 5, zz + Math.sin(u * 14 + v * 2) * 5 * v], (u, v) => k.copy(Math.floor(v * 7) % 3 === 1 ? b : col).multiplyScalar(0.8 + 0.2 * Math.sin(u * 14 + v * 2)).toArray())); };
    line(-430, 424, -150, 70, 62, CREAM, TEAL); line(-505, 424, -150, 46, 50, RED, CREAM); wood.push(put(tube([[-560, 428, -150], [-400, 420, -150], [-240, 428, -150]], 1.6, 16), CREAM, 0, 0, 0));
    const rug = canvasTexture(512, 340, (ctx, w, h) => { ctx.fillStyle = '#8f3a34'; ctx.fillRect(0, 0, w, h); for (const [i, c] of ['#e7cf9a', '#8f3a34', '#2f5f66', '#e7cf9a', '#7a2d2d'].entries()) { ctx.fillStyle = c; ctx.fillRect(12 + i * 13, 12 + i * 13, w - 24 - i * 26, h - 24 - i * 26); } ctx.fillStyle = '#e7cf9a'; for (let i = 0; i < 3; i++) star(ctx, w * (0.28 + i * 0.22), h / 2, i === 1 ? 54 : 34); ctx.strokeStyle = '#2f5f66'; ctx.lineWidth = 6; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(w * (0.28 + i * 0.22), h / 2, i === 1 ? 66 : 44, 0, TAU); ctx.stroke(); } speckle(ctx, w, h, stream(8), 7000, ['rgba(255,235,200,0.12)', 'rgba(20,5,5,0.16)'], 0.8, 2.2); });
    group.add(sheet(380, 250, surface(rug, 1), 60, 1.6, 60, { ry: 0.12 }));
    for (const [px, pz, w, h, c] of [[-150, -448, 120, 90, 0x3a5f7a], [-196, -436, 80, 104, 0x7a5a3a]]) { const at = inside(wood, px, h / 2, pz, { rx: -0.16 }), m = inside(matt, px, h / 2, pz, { rx: -0.16 }); for (const s of [-1, 1]) { at(cushion(10, h, 9, 3), BRASS, s * w / 2, 0, 0); at(cushion(w + 10, 10, 9, 3), BRASS, 0, s * h / 2, 0); } m(cushion(w, h, 3, 1), c, 0, 0, 0); m(ball(1, 12), 0xd9b38c, 0, 6, 1, { sx: 15, sy: 19, sz: 1.5 }); m(cushion(44, 30, 3, 1), 0x1c1f26, 0, -26, 1); }
    // Spare things on the floor: marbles, a ball, a paper plane somebody lost
    matt.push(put(ball(22, 20), RED, 440, 22, 150), put(new THREE.TorusGeometry(22.2, 1.6, 6, 28), CREAM, 440, 22, 150, { rx: 0.6 }), put(profile([[0, 0], [26, 6], [0, 3], [-26, 6]], 1, 0), CREAM, -20, 5, 170, { rx: -Math.PI / 2, rz: 0.7 }));
}

export const buildAttic = arena => {
    const group = new THREE.Group(), wood = [], matt = [], fabric = [];
    group.name = 'toybox:attic';
    shell(group, wood, arena); chimney(matt); trunk(wood, matt); wardrobe(wood, matt); gramophone(wood, matt); standing(wood, matt); boxes(wood, matt); soft(group, fabric, wood, matt);
    for (const [parts, look] of [[wood, { roughness: 0.7 }], [matt, { roughness: 0.5, side: THREE.DoubleSide }], [fabric, { roughness: 1, side: THREE.DoubleSide }]]) {
        const mesh = new THREE.Mesh(groundShade(bake(parts), 60, 0.6), kitMaterial({ flatShading: false, metalness: 0, ...look }));
        mesh.receiveShadow = true; mesh.castShadow = parts !== wood; group.add(mesh); // (the rafters are in the wood: they would shade all under them)
    }
    return { group: dress(group), blades: null };
};
