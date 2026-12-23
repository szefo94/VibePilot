/**
 * The road rug's room as it stands before anything moves: floor, rug and round mat, the wall of books, a town of building
 * blocks, and what else lies about in a children's room. What moves is in rugModels.js; the solids and the measures both follow
 * are in rugMap.js.
 *
 *   buildRug   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, contactShadows, cushion, cyl, glows, groundShade, inside, put, sheet, speckle, star, stream, surface, tube } from '../../world/roomKit.js';
import { HALL, HOUSES, MAT, PILE, RAMPS, RUG, SOFA, STREETS, WALL } from './rugMap.js';

const TAU = Math.PI * 2, OAK = 0xb98650, PINE = 0xd9b077, CREAM = 0xf5ead0, DARK = 0x2f343c, STEEL = 0xb4bdc6, RED = 0xd8493a, YELLOW = 0xf2bb30, BLUE = 0x3b7fc4, GREEN = 0x55a05a, ORANGE = 0xee8a3a, TEAL = 0x3a9a9a, PINK = 0xe88fa6, PLUM = 0x7a4a8a, WHITE = 0xfbf7ee;
const PAINTS = [RED, YELLOW, BLUE, GREEN, ORANGE, TEAL], SPINES = [0x8f2f2a, 0x24507a, 0x3f6b45, 0xc98a2c, 0x5b3a6b, 0xb9553a, 0x2f7f86, 0xd8c9a0, 0x394250, 0xa23b5a, 0x6d8c3a, 0xd06a3a];
const css = c => `#${c.toString(16).padStart(6, '0')}`;

// --- Floor, rug, walls ----------------------------------------------------------------------------------------------------------
function floors(group) {
    const rnd = stream(11), { x: X, z: Z } = HALL;
    const parquet = canvasTexture(1024, 1024, (c, w, h) => { // short boards, laid in bond, waxed
        const row = h / 16, board = w / 5;
        for (let j = 0; j < 16; j++) for (let i = -1; i < 6; i++) {
            const x = (i + (j % 2 ? 0.5 : 0) + (j % 3) * 0.13) * board, y = j * row; c.fillStyle = `hsl(${rnd(31, 37)}, ${rnd(30, 40)}%, ${rnd(54, 64)}%)`; c.fillRect(x, y, board, row);
            c.save(); c.beginPath(); c.rect(x, y, board, row); c.clip(); c.strokeStyle = 'rgba(96,56,22,0.16)'; c.lineWidth = 1.4;
            for (let k = 0; k < 6; k++) { const v = y + rnd(2, row - 2); c.beginPath(); c.moveTo(x, v); c.bezierCurveTo(x + board * 0.3, v + rnd(-9, 9), x + board * 0.7, v + rnd(-9, 9), x + board, v + rnd(-4, 4)); c.stroke(); } c.restore();
            c.fillStyle = 'rgba(66,36,14,0.6)'; c.fillRect(x, y, 2.2, row); c.fillRect(x, y, board, 2.2);
        }
        speckle(c, w, h, rnd, 1800, ['rgba(255,240,210,0.10)', 'rgba(60,30,10,0.08)'], 0.6, 1.8);
    }, [2, 2]);
    group.add(sheet(2 * X, 2 * Z, new THREE.MeshStandardMaterial({ map: parquet, roughness: 0.34, metalness: 0.05 }), 0, 0, 0));
    const W = 2 * RUG.x, D = RUG.z1 - RUG.z0, { x: xs, z: zs, w: wide } = STREETS;
    const town = canvasTexture(2048, 1046, (c, w, h) => {
        const k = w / W, U = x => (x + RUG.x) * k, T = z => (z - RUG.z0) * k, line = (x0, z0, x1, z1) => { c.beginPath(); c.moveTo(U(x0), T(z0)); c.lineTo(U(x1), T(z1)); c.stroke(); };
        c.fillStyle = '#74ad5c'; c.fillRect(0, 0, w, h); speckle(c, w, h, rnd, 9000, ['rgba(255,255,180,0.16)', 'rgba(30,80,30,0.16)', 'rgba(255,255,255,0.08)'], 1, 3.4);
        // The blocks between the streets: pavement, a car park, a pond, a playing field
        const blocks = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) blocks.push([xs[i] + wide / 2, zs[j] + wide / 2, xs[i + 1] - wide / 2, zs[j + 1] - wide / 2]);
        blocks.forEach(([x0, z0, x1, z1], i) => {
            c.fillStyle = '#d9cfb6'; c.fillRect(U(x0) - 7, T(z0) - 7, (x1 - x0) * k + 14, (z1 - z0) * k + 14); c.fillStyle = ['#8cc06a', '#e2bf86', '#c9c2b4', '#d6a98f', '#bdb7ab', '#8cc06a'][i]; c.fillRect(U(x0) + 7, T(z0) + 7, (x1 - x0) * k - 14, (z1 - z0) * k - 14);
            c.strokeStyle = 'rgba(90,80,60,0.35)'; c.lineWidth = 2; if (i !== 0 && i !== 5) for (let x = x0 + 24; x < x1; x += 24) line(x, z0 + 5, x, z1 - 5);
        });
        // Outside the ring road: a railway along the top, a pond, trees seen from above, a football pitch
        for (const [x, z, r] of [[-566, 200, 26], [-590, 268, 20], [-572, 430, 28], [566, 420, 26], [592, 200, 22], [560, 490, 18], [-590, 500, 18], [570, 270, 26]]) { for (const [q, tint] of [[1, '#3f7d3c'], [0.78, '#549a4c'], [0.4, '#74b863']]) { c.fillStyle = tint; c.beginPath(); for (let a = 0; a <= 24; a++) { const e = a / 24 * TAU, l = r * q * (1 + 0.08 * Math.sin(e * 8)) * k; c.lineTo(U(x) + Math.cos(e) * l, T(z) + Math.sin(e) * l); } c.fill(); } }
        c.fillStyle = '#5fb0d8'; c.strokeStyle = '#efe2b8'; c.lineWidth = 9; c.beginPath(); c.ellipse(U(-585), T(350), 40 * k, 30 * k, 0.3, 0, TAU); c.stroke(); c.fill(); c.beginPath(); c.ellipse(U(588), T(350), 36 * k, 44 * k, 0.2, 0, TAU); c.stroke(); c.fill();
        // Streets: kerb, tarmac, a dashed middle, crossings
        c.lineCap = 'butt'; const roads = (style, width, dash = []) => { c.strokeStyle = style; c.lineWidth = width * k; c.setLineDash(dash.map(v => v * k)); for (const x of xs) line(x, zs[0] - (dash.length ? 0 : width / 2), x, zs[2] + (dash.length ? 0 : width / 2)); for (const z of zs) line(xs[0] - (dash.length ? 0 : width / 2), z, xs[3] + (dash.length ? 0 : width / 2), z); c.setLineDash([]); };
        roads('#efe6cf', wide); roads('#5d6168', wide - 12); roads('#f6f1de', 3.4, [20, 15]);
        c.fillStyle = '#5d6168'; for (const x of xs) for (const z of zs) c.fillRect(U(x - 45), T(z - 45), 90 * k, 90 * k);
        c.fillStyle = '#f6f1de'; for (const x of xs) for (const z of zs) for (let i = 0; i < 6; i++) { const o = -40 + i * 14.4; if (z < zs[2]) c.fillRect(U(x + o), T(z + 50), 8 * k, 17 * k); if (x < xs[3]) c.fillRect(U(x + 50), T(z + o), 17 * k, 8 * k); }
        for (const [x, z] of [[-320, 330], [320, 90], [160, 450]]) { c.save(); c.translate(U(x), T(z)); if (x === 160) c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(-26, -34); c.lineTo(-4, -34); c.lineTo(-4, -46); c.lineTo(24, -28); c.lineTo(-4, -10); c.lineTo(-4, -22); c.lineTo(-26, -22); c.fill(); c.restore(); }
        c.fillStyle = '#c96a3a'; c.beginPath(); c.arc(U(0), T(210), 64 * k, 0, TAU); c.fill(); c.strokeStyle = '#f3dfae'; c.lineWidth = 4 * k; for (const r of [60, 42]) { c.beginPath(); c.arc(U(0), T(210), r * k, 0, TAU); c.stroke(); } // the square with the music box
        // The way in from the gate, and a woven edge
        c.fillStyle = '#5d6168'; c.fillRect(U(-60), 0, 120 * k, T(zs[0] - 45)); c.strokeStyle = '#2f5f8f'; c.lineWidth = 26; c.strokeRect(13, 13, w - 26, h - 26); c.strokeStyle = '#f2bb30'; c.lineWidth = 5; c.strokeRect(31, 31, w - 62, h - 62);
        speckle(c, w, h, rnd, 26000, ['rgba(255,255,255,0.09)', 'rgba(0,0,0,0.09)'], 0.7, 1.9); // pile
        c.strokeStyle = 'rgba(0,0,0,0.045)'; c.lineWidth = 1; for (let y = 0; y < h; y += 5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    });
    town.anisotropy = 8; group.add(sheet(W, D, surface(town, 1), 0, 1.2, (RUG.z0 + RUG.z1) / 2));
    const round = canvasTexture(768, 768, (c, w) => {
        const m = w / 2; [[1, '#e9dfc6'], [0.93, '#d8693f'], [0.76, '#f3dda0'], [0.7, '#3f7f86'], [0.46, '#f3dda0'], [0.41, '#d8693f'], [0.2, '#f6efda']].forEach(([r, tint]) => { c.fillStyle = tint; c.beginPath(); c.arc(m, m, m * r, 0, TAU); c.fill(); });
        c.fillStyle = '#f3dda0'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; star(c, m + Math.cos(a) * m * 0.58, m + Math.sin(a) * m * 0.58, 26); } c.strokeStyle = 'rgba(0,0,0,0.07)'; c.lineWidth = 2; for (let r = 6; r < m; r += 7) { c.beginPath(); c.arc(m, m, r, 0, TAU); c.stroke(); }
        speckle(c, w, w, rnd, 6000, ['rgba(255,255,255,0.1)', 'rgba(0,0,0,0.08)'], 0.7, 1.8);
    });
    const disc = sheet(1, 1, surface(round, 1), MAT.x, 1.4, MAT.z); disc.geometry.dispose(); disc.geometry = new THREE.CircleGeometry(MAT.r, 60); group.add(disc);
}

function walls(group, wood, matt, arena) {
    const rnd = stream(5), { x: X, z: Z, h: H } = HALL;
    const paper = canvasTexture(1024, 512, (c, w, h) => { // sky with clouds and hot-air balloons over a painted dado
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fd0e6'); g.addColorStop(1, '#d3e9ec'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 13; i++) { const x = rnd(40, w - 40), y = rnd(30, h * 0.62), r = rnd(12, 24); c.fillStyle = 'rgba(255,255,255,0.86)'; for (const [a, b, q] of [[0, 0, 1], [1, 0.2, 0.8], [-1, 0.2, 0.75], [0.4, -0.5, 0.8], [1.8, 0.4, 0.5], [-1.7, 0.4, 0.5]]) { c.beginPath(); c.arc(x + a * r, y + b * r, r * q, 0, TAU); c.fill(); } }
        for (let i = 0; i < 6; i++) { const x = 80 + i * 170 + rnd(-20, 20), y = rnd(70, h * 0.5); for (let s = 0; s < 5; s++) { c.fillStyle = css(PAINTS[(i + s) % 6]); c.beginPath(); c.ellipse(x, y, 26 - s * 6 > 2 ? 26 - s * 6 : 2, 30, 0, 0, TAU); c.fill(); } c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 12, y + 26); c.lineTo(x - 6, y + 46); c.moveTo(x + 12, y + 26); c.lineTo(x + 6, y + 46); c.stroke(); c.fillStyle = '#a8713c'; c.fillRect(x - 7, y + 45, 14, 10); }
        c.fillStyle = '#f3ead4'; c.fillRect(0, h * 0.76, w, h * 0.24); c.strokeStyle = 'rgba(150,130,96,0.4)'; c.lineWidth = 2; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, h * 0.77); c.lineTo(x, h); c.stroke(); } speckle(c, w, h, rnd, 1200, ['rgba(255,255,255,0.12)', 'rgba(80,60,40,0.04)'], 0.6, 2);
    });
    const m = surface(paper, 0.95);
    group.add(sheet(2 * X, H, m, 0, H / 2, Z, { rx: 0, ry: Math.PI }), sheet(2 * X, H, m, 0, H / 2, -Z, { rx: 0 }), sheet(2 * Z, H, m, X, H / 2, 0, { rx: 0, ry: -Math.PI / 2 }), sheet(2 * Z, H, m, -X, H / 2, 0, { rx: 0, ry: Math.PI / 2 }));
    group.add(sheet(2 * X, 2 * Z, new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 1, emissive: 0x3a342a }), 0, H, 0, { rx: Math.PI / 2 }));
    for (const s of [-1, 1]) { wood.push(put(cushion(2 * X, 34, 9, 2), WHITE, 0, 17, s * (Z - 4)), put(cushion(9, 34, 2 * Z, 2), WHITE, s * (X - 4), 17, 0), put(cushion(2 * X, 9, 11, 3), WHITE, 0, H * 0.24, s * (Z - 5)), put(cushion(11, 9, 2 * Z, 3), WHITE, s * (X - 5), H * 0.24, 0)); }
    // West: a tall window with the afternoon in it, curtains, a radiator with a sock on it
    const pane = canvasTexture(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#bfe3f4'); g.addColorStop(0.62, '#fff0c6'); g.addColorStop(1, '#8fb86a'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 11; i++) { c.fillStyle = `hsl(${rnd(86, 112)}, 38%, ${rnd(34, 50)}%)`; c.beginPath(); c.arc(i * w / 10, h * rnd(0.86, 1.02), rnd(16, 38), 0, TAU); c.fill(); } });
    const wz = -250; group.add(sheet(320, 320, new THREE.MeshBasicMaterial({ map: pane }), -X + 3, 410, wz, { rx: 0, ry: Math.PI / 2 }));
    for (const z of [-168, 0, 168]) wood.push(put(cushion(16, 344, z ? 18 : 9, 3), WHITE, -X + 8, 410, wz + z)); for (const y of [240, 430, 580]) wood.push(put(cushion(16, y === 430 ? 8 : 18, 350, 3), WHITE, -X + 8, y, wz)); wood.push(put(cushion(54, 10, 380, 4), WHITE, -X + 24, 236, wz));
    matt.push(put(cyl(5, 5, 500, 14), OAK, -X + 34, 606, wz, { rx: Math.PI / 2 })); for (const s of [-1, 1]) { matt.push(put(ball(10), OAK, -X + 34, 606, wz + s * 250)); for (let i = 0; i < 6; i++) matt.push(put(cyl(11, 14, 400, 12), i % 2 ? 0xe8c15a : 0xf0d27c, -X + 34 + (i % 2) * 8, 404, wz + s * (186 + i * 11))); }
    for (let i = 0; i < 14; i++) matt.push(put(cushion(16, 120, 18, 6), WHITE, -X + 24, 110, wz - 130 + i * 20)); for (const y of [64, 156]) matt.push(put(cyl(5, 5, 290, 12), WHITE, -X + 24, y, wz, { rx: Math.PI / 2 })); matt.push(put(cushion(30, 44, 22, 8), RED, -X + 26, 150, wz + 60), put(cushion(30, 10, 23, 5), WHITE, -X + 26, 166, wz + 60), put(cushion(30, 16, 38, 8), RED, -X + 32, 130, wz + 68));
    group.add(glows([{ at: [-X + 14, 410, wz], w: 620, h: 620, color: 0xfff0c8, k: 0.3, ry: Math.PI / 2 }, { at: [-250, 1.9, -110], w: 560, h: 520, color: 0xffe2a4, k: 0.2, rx: -Math.PI / 2 }]));
    // East: the door ajar for the cat, a height chart; north: shelves, pictures, a string of flags
    wood.push(put(cushion(12, 500, 250, 3), 0xe9dcc0, X - 7, 250, 330)); for (const [y, h] of [[130, 190], [370, 210]]) wood.push(put(cushion(8, h, 180, 4), 0xdccba6, X - 14, y, 330)); for (const s of [-1, 1]) wood.push(put(cushion(18, 520, 20, 3), WHITE, X - 9, 260, 330 + s * 134)); wood.push(put(cushion(18, 20, 290, 3), WHITE, X - 9, 520, 330)); matt.push(put(ball(9), YELLOW, X - 26, 236, 236), put(cyl(4, 4, 18, 10), YELLOW, X - 16, 236, 236, { rz: Math.PI / 2 }));
    wood.push(put(cushion(5, 380, 44, 2), YELLOW, X - 4, 300, 60)); for (let i = 0; i < 19; i++) matt.push(put(block(2, 2.4, i % 5 ? 14 : 26), DARK, X - 7, 122 + i * 19.6, 70 - (i % 5 ? 0 : 6))); matt.push(put(ball(20), YELLOW, X - 5, 505, 60, { }));
    for (const [x, y, w] of [[-330, 330, 420], [330, 300, 360]]) {
        wood.push(put(cushion(w, 12, 70, 3), PINE, x, y, Z - 36)); for (const s of [-1, 1]) wood.push(put(profile([[0, 0], [54, 0], [0, -44]], 7, 1), PINE, x + s * (w / 2 - 34), y - 6, Z - 8, { ry: Math.PI / 2 }));
        let u = x - w / 2 + 16; for (let i = 0; i < 12; i++) { const t = rnd(9, 20), h = rnd(58, 92); wood.push(put(cushion(t, h, 48, 2), SPINES[i % 12], u + t / 2, y + 6 + h / 2, Z - 32), put(block(t - 3, 3, 1), 0xf3dfae, u + t / 2, y + 6 + h * 0.78, Z - 56.4)); u += t + 1; }
    }
    let t = inside(matt, -190, 336, Z - 36, { ry: Math.PI }); t(ball(26, 20), BLUE, 0, 46, 0); t(new THREE.TorusGeometry(30, 2, 8, 30, 4), OAK, 0, 46, 0, { rz: -1 }); t(cyl(15, 18, 6, 20), OAK, 0, 9, 0); t(cyl(2.4, 2.4, 14, 8), OAK, 0, 16, 0); for (const [a, b] of [[0.3, 0.5], [2, 0], [3.6, 0.4], [5, -0.3]]) t(ball(10), GREEN, Math.sin(a) * 18, 46 + b * 22, Math.cos(a) * 18);
    t = inside(matt, 440, 306, Z - 36, { ry: Math.PI }); t(cushion(64, 40, 34, 8), RED, 0, 30, 0); for (const s of [-1, 1]) for (const v of [-1, 1]) t(cyl(9, 9, 6, 16), DARK, s * 20, 10, v * 17, { rx: Math.PI / 2 }); t(cushion(34, 20, 30, 6), 0xcfe8f0, 4, 56, 0);
    const art = canvasTexture(512, 256, (c, w, h) => { // three of the owner's own works
        c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.lineCap = 'round'; c.lineWidth = 7; c.strokeStyle = '#3f8f46'; c.beginPath(); c.moveTo(10, 220); c.lineTo(160, 216); c.stroke(); c.strokeStyle = '#d8493a'; c.strokeRect(46, 130, 70, 84); c.beginPath(); c.moveTo(38, 132); c.lineTo(82, 84); c.lineTo(126, 132); c.stroke(); c.strokeStyle = '#f2bb30'; c.beginPath(); c.arc(140, 44, 18, 0, TAU); c.stroke();
        c.strokeStyle = '#4a5a2a'; c.strokeRect(196, 150, 116, 38); c.strokeRect(228, 116, 50, 34); c.beginPath(); c.moveTo(278, 128); c.lineTo(330, 120); c.stroke(); c.strokeStyle = '#2f343c'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(208 + i * 31, 202, 13, 0, TAU); c.stroke(); } c.strokeStyle = '#ee8a3a'; c.beginPath(); c.moveTo(338, 118); c.lineTo(352, 104); c.moveTo(340, 124); c.lineTo(356, 128); c.stroke();
        c.strokeStyle = '#3b7fc4'; c.beginPath(); c.arc(436, 80, 24, 0, TAU); c.moveTo(436, 104); c.lineTo(436, 170); c.moveTo(400, 130); c.lineTo(472, 124); c.moveTo(436, 170); c.lineTo(410, 224); c.moveTo(436, 170); c.lineTo(464, 222); c.stroke();
    });
    group.add(sheet(300, 150, surface(art, 0.95), 0, 470, Z - 9, { rx: 0, ry: Math.PI })); for (const x of [-101, 0, 101]) { for (const s of [-1, 1]) wood.push(put(cushion(7, 164, 8, 2), [RED, YELLOW, BLUE][(x + 101) / 101 | 0], x + s * 48, 470, Z - 9)); wood.push(put(cushion(102, 7, 8, 2), [RED, YELLOW, BLUE][(x + 101) / 101 | 0], x, 548, Z - 9), put(cushion(102, 7, 8, 2), [RED, YELLOW, BLUE][(x + 101) / 101 | 0], x, 392, Z - 9)); }
    const sag = x => 610 - 50 * (1 - ((x + X) % 467 / 233.5 - 1) ** 2), rope = []; for (let i = 0; i <= 60; i++) { const x = -X + i / 60 * 2 * X; rope.push([x, sag(x), Z - 16]); } matt.push(put(tube(rope, 1.4, 120, 5), CREAM, 0, 0, 0)); for (let i = 0; i < 34; i++) { const x = -X + 24 + i * 41; matt.push(put(profile([[-13, 0], [13, 0], [0, -34]], 1), PAINTS[i % 6], x, sag(x), Z - 16)); }
    // A paper lantern
    matt.push(put(cyl(1.5, 1.5, 70, 6), DARK, 0, H - 35, 160)); for (let i = 0; i < 11; i++) { const a = (i - 5) / 5.6; matt.push(put(new THREE.TorusGeometry(Math.cos(a * 1.35) * 66, 5.4, 6, 34), 0xfff1cf, 0, H - 124 + a * 56, 160, { rx: Math.PI / 2 })); }
    group.add(glows([{ at: [0, H - 124, 160], w: 330, h: 330, color: 0xffe9b8, k: 0.25, rx: Math.PI / 2 }]), contactShadows(arena.solids));
}

// --- Books, rulers, the den -------------------------------------------------------------------------------------------------------
function books(wood, matt) {
    const rnd = stream(23), top = WALL.h - 4;
    for (const s of [-1, 1]) {
        for (let x = WALL.gate, i = 0; x < HALL.x - 6; i++) {
            const w = Math.min(rnd(13, 27), HALL.x - x), h = top - rnd(0, 7), at = s * (x + w / 2), c = SPINES[(i * 5 + (s > 0 ? 3 : 0)) % 12], d = WALL.d - rnd(0, 5); x += w;
            wood.push(put(cushion(w - 0.8, h, d, 2.4), c, at, h / 2, WALL.z), put(block(w - 5, h - 5, 1.5), 0xf1e6ca, at, h / 2 + 1, WALL.z + d / 2)); // spine to the yard, pages to the town
            if (i % 3 === 0) matt.push(put(block(w - 4, 14, 1), 0xf3dfae, at, h * 0.68, WALL.z - d / 2 - 0.3)); else if (i % 3 === 1) matt.push(...[0.2, 0.26, 0.8].map(k => put(block(w - 2.4, 2, 1), 0xe3bd62, at, h * k, WALL.z - d / 2 - 0.3))); else matt.push(put(cyl(Math.min(5, w / 3), Math.min(5, w / 3), 1, 16), CREAM, at, h * 0.6, WALL.z - d / 2 - 0.3, { rx: Math.PI / 2 }), put(block(3, 30, 1), CREAM, at, h * 0.3, WALL.z - d / 2 - 0.3));
        }
        const mid = s * (WALL.gate + (HALL.x - WALL.gate) / 2), long = HALL.x - WALL.gate - 2; // a slat along the top: the dominoes stand on it
        wood.push(put(cushion(long, 4, WALL.d - 4, 1), PINE, mid, WALL.h - 2, WALL.z)); for (let i = 0; i < 62; i++) matt.push(put(block(0.9, 0.5, i % 5 ? 6 : 11), DARK, s * (WALL.gate + 8 + i * 10), WALL.h + 0.1, WALL.z - WALL.d / 2 + (i % 5 ? 6 : 8.5)));
    }
    // The den: atlases on edge, one for a roof, a pencil box across the way in
    const slab = (x, y, z, w, h, d, c) => { wood.push(put(cushion(w, h, d, 2.4), c, x, y + h / 2, z)); };
    for (let i = 0; i < 5; i++) slab(575 + i * 18.5, 0, -140, 17.6, 62 - (i % 2) * 2, 15, SPINES[(i * 3 + 1) % 12]); for (let i = 0; i < 6; i++) slab(566, 0, -135 + i * 17.4, 15, 62 - (i % 3), 16.6, SPINES[(i * 7 + 2) % 12]);
    slab(610, 62, -92, 104, 12, 112, 0x8f2f2a); wood.push(put(block(98, 8, 106), 0xf1e6ca, 611, 68, -91)); matt.push(put(cyl(15, 15, 0.8, 26), YELLOW, 610, 74.2, -92), put(cushion(40, 17, 13, 3), TEAL, 680, 8.5, -146), put(cushion(34, 2, 10, 1), YELLOW, 680, 17.4, -146));
    // Rulers as ramps, the block under the upper end
    for (const r of RAMPS) {
        const a = Math.atan2(r.h, r.l), len = Math.hypot(r.l, r.h) + 3, w = inside(wood, r.x, 0, r.z, { ry: r.yaw }), m = inside(matt, r.x, 0, r.z, { ry: r.yaw }), at = (u, up) => [r.h * u / r.l + up * Math.cos(a), u - up * Math.sin(a)];
        const [y, z] = at(r.l / 2, -2); w(cushion(r.w, 4, len, 1.2), r === RAMPS[1] ? 0xf0c84a : PINE, 0, y, z, { rx: -a });
        for (let i = 1; i < 20; i++) { const [v, q] = at(i / 20 * r.l, 0.2); m(block(i % 5 ? 9 : 16, 0.6, 1), DARK, r.w / 2 - (i % 5 ? 6 : 9.5), v, q, { rx: -a }); } const [v, q] = at(r.l * 0.5, 0.2); m(cyl(4, 4, 0.7, 16), DARK, -r.w / 2 + 12, v, q, { rx: -a });
        w(cushion(r.w - 8, r.h - 6, 14, 2), PAINTS[Math.round(r.h) % 6], 0, (r.h - 6) / 2, r.l - 7); for (const s of [-1, 1]) m(cyl(7, 7, 14.6, 18), CREAM, s * 14, (r.h - 6) / 2, r.l - 7, { rx: Math.PI / 2 });
    }
    // A pile of comics, the topmost open
    for (let i = 0, y = 0; y < PILE.h - 1; i++) { const h = Math.min(5.5, PILE.h - y), ry = rnd(-0.09, 0.09); wood.push(put(cushion(PILE.w - 8, h, PILE.d - 8, 1), PAINTS[(i * 4 + 1) % 6], PILE.x + rnd(-3, 3), y + h / 2, PILE.z + rnd(-3, 3), { ry }), put(block(PILE.w - 12, h * 0.5, PILE.d - 6), WHITE, PILE.x, y + h / 2, PILE.z, { ry })); y += h; }
}
function comic(group) {
    const page = canvasTexture(512, 448, (c, w, h) => {
        c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, h); c.lineWidth = 5; c.strokeStyle = '#1d2026';
        const cells = [[14, 14, 224, 130, '#ffd84a'], [14, 156, 104, 130, '#7cc7ec'], [130, 156, 108, 130, '#f08a6a'], [14, 298, 224, 134, '#9fdc8a'], [274, 14, 104, 200, '#f08a6a'], [390, 14, 106, 200, '#ffd84a'], [274, 226, 222, 206, '#7cc7ec']];
        for (const [x, y, a, b, tint] of cells) { c.fillStyle = tint; c.fillRect(x, y, a, b); c.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(x + 6 + (i % 10) * a / 10, y + 6 + (i / 10 | 0) * b / 6, 2.4, 0, TAU); c.fill(); } c.strokeRect(x, y, a, b); }
        const bang = (x, y, r) => { c.fillStyle = '#fffdf4'; c.beginPath(); for (let i = 0; i < 24; i++) { const e = i / 24 * TAU, q = i % 2 ? r : r * 0.62; c.lineTo(x + Math.cos(e) * q, y + Math.sin(e) * q * 0.75); } c.closePath(); c.fill(); c.stroke(); }; bang(384, 330, 92); bang(126, 78, 62);
        c.fillStyle = '#d8493a'; c.font = 'bold 54px Impact, sans-serif'; c.textAlign = 'center'; c.fillText('BUM!', 384, 348); c.font = 'bold 34px Impact, sans-serif'; c.fillText('BRRR!', 126, 90); c.fillStyle = '#5f7a3a'; c.fillRect(50, 360, 120, 34); c.fillRect(84, 330, 52, 32); c.fillRect(134, 338, 70, 9);
    });
    group.add(sheet(PILE.w - 6, PILE.d - 6, surface(page, 0.7), PILE.x, PILE.h + 0.5, PILE.z));
}

// --- The town: houses of building blocks ----------------------------------------------------------------------------------------------
function town(wood, matt) {
    HOUSES.forEach((o, n) => {
        const w = o.max[0] - o.min[0], h = o.max[1] - o.min[1], d = o.max[2] - o.min[2], x = (o.min[0] + o.max[0]) / 2, z = (o.min[2] + o.max[2]) / 2, b = inside(wood, x, 0, z), m = inside(matt, x, 0, z);
        const wall = PAINTS[n % 6], other = PAINTS[(n + 2) % 6], roofH = Math.min(30, h * 0.32), body = h - roofH, rows = Math.max(2, Math.round(body / 22)), up = body / rows;
        for (let j = 0; j < rows; j++) { // courses of blocks, two or three to each, joints staggered
            const cut = j % 2 ? 0.5 : 0.34, a = w * cut, tint = j % 3 === 1 ? PINE : j % 3 ? CREAM : wall; b(cushion(a - 0.6, up - 0.5, d, 2.2), tint, -w / 2 + a / 2, up * (j + 0.5), 0); b(cushion(w - a - 0.6, up - 0.5, d - 0.4, 2.2), j % 3 === 1 ? wall : tint === CREAM ? other : PINE, a / 2, up * (j + 0.5), 0);
        }
        for (const s of [-1, 1]) for (let j = 1; j < rows; j++) for (const k of w > 120 ? [-0.36, -0.12, 0.12, 0.36] : [-0.25, 0.25]) { m(cushion(13, up * 0.66, 2, 1), WHITE, k * w, up * (j + 0.5), s * (d / 2 + 0.2)); m(cushion(9, up * 0.48, 2, 0.6), 0x4d86b4, k * w, up * (j + 0.5), s * (d / 2 + 0.9)); }
        for (const s of [-1, 1]) for (let j = 1; j < rows; j++) for (const k of [-0.24, 0.24]) { m(cushion(2, up * 0.6, 12, 0.8), 0x4d86b4, s * (w / 2 + 0.3), up * (j + 0.5), k * d); }
        for (const s of [-1, 1]) { m(cushion(17, up * 0.92, 2, 1.4), OAK, 0, up * 0.47, s * (d / 2 + 0.4)); m(ball(1.2, 8), YELLOW, 5, up * 0.45, s * (d / 2 + 2)); }
        const kind = n % 4; // roofs: a gable along x, along z, a flat one with battlements, a round-topped block
        if (kind === 0) b(profile([[-d / 2 - 3, 0], [d / 2 + 3, 0], [0, roofH]], w + 4, 1), other, 0, body, 0, { ry: Math.PI / 2 });
        else if (kind === 1) b(profile([[-w / 2 - 3, 0], [w / 2 + 3, 0], [0, roofH]], d + 4, 1), RED, 0, body, 0);
        else if (kind === 2) { b(cushion(w + 3, 8, d + 3, 2), other, 0, body + 4, 0); for (const u of [-1, -0.33, 0.33, 1]) for (const v of [-1, 1]) b(cushion(13, roofH - 9, 13, 2), other, u * (w / 2 - 7), body + 8 + (roofH - 9) / 2, v * (d / 2 - 7)); }
        else { const r = Math.min(w, d) / 2; b(cushion(w, 6, d, 2), YELLOW, 0, body + 3, 0); b(new THREE.CylinderGeometry(r * 0.9, r * 0.9, Math.max(w, d) * 0.94, 26, 1, false, 0, Math.PI).scale(1, 1, (roofH - 6) / (r * 0.9)), other, 0, body + 6, 0, w > d ? { rz: Math.PI / 2, rx: -Math.PI / 2, order: 'XYZ' } : { rx: -Math.PI / 2 }); }
        if (kind < 2) { m(cushion(8, 18, 8, 1.4), 0xb06a4a, w * 0.26, body + roofH * 0.62, d * 0.16); m(cushion(10, 3, 10, 1), DARK, w * 0.26, body + roofH * 0.62 + 9, d * 0.16); }
    });
    // Signs of what they are, trees on stands, lamp posts, road signs, parked cars in the yards behind the houses
    const sign = (x, y, z, c, t) => { matt.push(put(cushion(40, 13, 3, 1.4), c, x, y, z), ...[-12, 0, 12].map(k => put(cushion(6, 5, 1.6, 0.7), t, x + k, y, z + (z < 260 ? -2 : -2)))); }; sign(-375, 34, 145, CREAM, RED); sign(372, 40, 149, RED, YELLOW); sign(0, 40, 442, BLUE, WHITE); sign(-370, 38, 390, RED, WHITE); sign(268, 44, 392, PLUM, YELLOW);
    const tree = (x, z, k) => { wood.push(put(cyl(8 * k, 9 * k, 3, 18), PINE, x, 2.6, z), put(cyl(2.4, 2.8, 16 * k, 10), OAK, x, 4 + 8 * k, z)); for (let i = 0; i < 3; i++) wood.push(put(new THREE.ConeGeometry((16 - i * 3.6) * k, 19 * k, 16), i % 2 ? 0x5aa860 : 0x468f50, x, (22 + i * 11) * k, z)); };
    for (const [x, z, k] of [[-566, 210, 1.2], [-586, 262, 1], [-570, 436, 1.3], [566, 430, 1.2], [590, 196, 1.1], [-86, 246, 1], [84, 172, 0.9], [-318, 288, 0.9], [90, 420, 1], [70, 408, 0.8], [312, 208, 0.9], [-314, 398, 0.8], [330, 512, 0.9], [-590, 610, 1.1]]) tree(x, z, k);
    for (const [x, z] of [[-222, 148], [222, 148], [-98, 388], [98, 512], [-422, 512], [422, 272], [-98, 152], [222, 512]]) { matt.push(put(cyl(4, 5, 3, 14), DARK, x, 2.5, z), put(cyl(1.1, 1.4, 52, 8), DARK, x, 28, z), put(ball(5), 0xfff0b0, x, 57, z), put(cyl(1.5, 5, 4, 12), DARK, x, 61, z)); }
    for (const [x, z, c, s] of [[-98, 148, RED, 8], [98, 272, YELLOW, 4], [-422, 388, BLUE, 24], [422, 512, RED, 3], [-222, 512, YELLOW, 4]]) matt.push(put(cyl(1, 1.2, 34, 8), WHITE, x + 9, 17, z + 9), put(cyl(8, 8, 1.6, s), c, x + 9, 38, z + 9, { rx: Math.PI / 2 }), put(cyl(5, 5, 2, s), WHITE, x + 9, 38, z + 9, { rx: Math.PI / 2 }));
    for (const [x, z, ry, c] of [[-60, 268, 1.57, YELLOW], [62, 150, 1.5, BLUE], [-322, 240, 0.1, ORANGE], [318, 246, 0.05, PINK], [40, 414, 1.6, RED], [-318, 500, 0, TEAL], [320, 440, 3.1, GREEN]]) {
        const t = inside(matt, x, 1, z, { ry }); t(cushion(15, 7, 30, 2.6), c, 0, 6.5, 0); t(cushion(13, 6.4, 15, 2.6), 0xcfe8f0, 0, 12, -2); t(cushion(12, 1.6, 13, 0.8), c, 0, 15.2, -2); for (const a of [-1, 1]) { for (const b of [-1, 1]) t(cyl(3.6, 3.6, 3, 14), DARK, a * 7, 3.6, b * 9, { rz: Math.PI / 2 }); t(ball(1.3, 8), 0xfff2b8, a * 4.6, 7, 15); }
    }
}

// --- The big things round the edge --------------------------------------------------------------------------------------------------------
function furniture(wood, matt, soft) {
    const s = inside(soft, SOFA.x, 0, SOFA.z), W = SOFA.w, CLOTH = 0x5a7f9c, LIGHT = 0x6c92ae; // the sofa: only its lower half matters to a tank
    s(cushion(W, 62, SOFA.d, 12), CLOTH, 0, SOFA.gap + 31, 0); for (let i = 0; i < 3; i++) s(cushion(W / 3 - 44, 44, SOFA.d - 4, 18, 5), LIGHT, (i - 1) * (W / 3 - 38), SOFA.gap + 82, 2); for (let i = 0; i < 3; i++) s(cushion(W / 3 - 44, 120, 40, 18, 6), LIGHT, (i - 1) * (W / 3 - 38), SOFA.gap + 152, -36);
    s(cushion(W, 190, 26, 12), CLOTH, 0, SOFA.gap + 95, -46); for (const a of [-1, 1]) { s(cushion(66, 140, SOFA.d, 22), CLOTH, a * (W / 2 - 33), SOFA.gap + 70, 0); for (const z of [-34, 34]) wood.push(put(cyl(14, 10, SOFA.gap, 20), OAK, SOFA.x + a * (W / 2 - 26), SOFA.gap / 2, SOFA.z + z)); } s(cushion(W - 80, 3, 3, 1), 0x3f5f78, 0, SOFA.gap + 8, SOFA.d / 2); s(cushion(92, 84, 26, 22, 8), YELLOW, -230, SOFA.gap + 140, 4, { rx: -0.3, rz: 0.2 }); s(cushion(92, 84, 26, 22, 8), RED, 250, SOFA.gap + 140, 4, { rx: -0.3, rz: -0.3 });
    const p = inside(soft, 180, 0, SOFA.z + 4); p(cushion(150, 5, 128, 2.4), 0xe8a05a, 0, SOFA.gap + 107, 0); for (let i = 0; i < 8; i++) p(cushion(16, 78, 5, 2.4), i % 2 ? 0xe8a05a : CREAM, -66 + i * 18.8, SOFA.gap + 67, 64); // a blanket over the edge
    // The tin drum with its sticks, the toy chest, encyclopedias, the basket, the teddy, the stacking tower
    const d = inside(matt, -400, 0, -400); d(cyl(60, 60, 78, 44), RED, 0, 46, 0); for (const y of [6, 86]) d(cyl(62, 62, 11, 44), YELLOW, 0, y, 0); d(cyl(58, 58, 1.6, 40), CREAM, 0, 91.4, 0); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = (i + 0.5) / 16 * TAU; for (const [e, tilt] of [[a, 0.17], [q, -0.17]]) d(cyl(1.1, 1.1, 72, 6), CREAM, Math.sin(e) * 61.4, 46, Math.cos(e) * 61.4, { ry: e, rz: tilt }); } for (const [x, ry] of [[-10, 0.5], [16, -0.4]]) { d(cyl(2.4, 3, 88, 10), OAK, x, 95, 0, { rx: Math.PI / 2, ry: 0, rz: ry }); d(ball(5.6), OAK, x - Math.sin(ry) * -44, 95, 44 * Math.cos(ry)); }
    const c = inside(wood, -590, 0, -560, { ry: 0.5 }), k = inside(matt, -590, 0, -560, { ry: 0.5 }); for (let j = 0; j < 4; j++) c(cushion(150, 20.5, 98, 2), j % 2 ? PINE : 0xcf9d62, 0, 11 + j * 21, 0); for (const a of [-1, 1]) { c(cushion(12, 86, 102, 2), OAK, a * 69, 43, 0); k(ball(4.4), STEEL, a * 40, 52, 51); k(new THREE.TorusGeometry(9, 2, 8, 18, Math.PI), STEEL, a * 40, 50, 52, { rz: Math.PI }); } c(cushion(154, 9, 104, 3), OAK, 0, 104, -8, { rx: -0.22 }); k(ball(22, 18), BLUE, -30, 98, 20); k(cushion(24, 40, 24, 3), RED, 34, 96, 22, { rz: 0.4 }); k(cushion(44, 10, 3, 1.4), YELLOW, 0, 62, 50.4);
    const e = inside(wood, 330, 0, -480, { ry: 0.3 }), ek = inside(matt, 330, 0, -480, { ry: 0.3 }); for (let i = 0; i < 4; i++) { const ry = (i % 2 ? 0.05 : -0.05); e(cushion(98, 20.6, 82, 2.4), SPINES[[1, 0, 2, 4][i]], 0, 10.7 + i * 21.5, 0, { ry }); e(block(94, 15, 80), 0xf1e6ca, 3, 10.7 + i * 21.5, 2.4, { ry }); ek(block(1, 12, 34), 0xe3bd62, -49.4, 10.7 + i * 21.5, 0, { ry }); }
    ek(cyl(12, 11, 26, 20), WHITE, 18, 99, 6); ek(new THREE.TorusGeometry(7, 2, 8, 16), WHITE, 32, 99, 6); ek(cyl(10.6, 10.6, 1, 20), 0x7a4a24, 18, 111, 6); // cocoa, forgotten
    const b = inside(soft, 560, 0, -290); for (let j = 0; j < 9; j++) b(new THREE.TorusGeometry(54 + j * 0.8, 7.4, 8, 36), j % 2 ? 0xc79a5a : 0xb98650, 0, 8 + j * 14, 0, { rx: Math.PI / 2 }); b(cyl(54, 52, 118, 30), 0xa87a44, 0, 60, 0); for (const [x, y, z, r, tint] of [[-18, 126, 12, 25, RED], [22, 122, -10, 24, YELLOW], [6, 128, 30, 18, TEAL], [-14, 122, -24, 20, PINK]]) b(ball(r, 18), tint, x, y, z); b(cushion(16, 60, 16, 6), 0xc99a66, 34, 142, 18, { rz: -0.4 });
    const t = inside(soft, -600, 0, 640, { ry: 2.4 }), FUR = 0xb8814a, PALE = 0xe6c391; t(ball(44, 22), FUR, 0, 42, -6, { sy: 1.05 }); t(ball(30, 18), PALE, 0, 42, 14); t(ball(32, 22), FUR, 0, 98, 0); t(ball(15, 16), PALE, 0, 92, 24); t(ball(4.6), DARK, 0, 98, 37); for (const a of [-1, 1]) { t(ball(11), FUR, a * 25, 122, -2); t(ball(7), PALE, a * 25, 122, 7); t(ball(3, 10), DARK, a * 11, 104, 28); t(ball(17, 16), FUR, a * 30, 16, 32, { sz: 1.5 }); t(ball(10), PALE, a * 32, 16, 54); t(cushion(22, 50, 24, 10), FUR, a * 44, 54, 4, { rz: a * 0.5 }); } t(cushion(30, 10, 8, 4), RED, 0, 72, 30); t(ball(6), RED, 0, 72, 34);
    const q = inside(matt, 610, 0, 620); q(cyl(5, 5, 200, 14), CREAM, 0, 100, 0); q(cyl(42, 44, 8, 36), OAK, 0, 4, 0); for (let i = 0; i < 8; i++) q(new THREE.TorusGeometry(31 - i * 2.4, 11.4, 14, 36), PAINTS[(i * 5) % 6], 0, 19 + i * 21.4, 0, { rx: Math.PI / 2 }); q(ball(14, 18), RED, 0, 198, 0);
}
/** What lies about: low enough to drive over, too light to mind. */
function clutter(wood, matt) {
    const rnd = stream(77), brick = (x, z, ry, c, n = 4, m = 2) => { const t = inside(matt, x, 0, z, { ry }); t(cushion(n * 6, 6, m * 6, 0.7), c, 0, 3, 0); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) t(cyl(1.8, 1.8, 1.6, 10), c, (i - (n - 1) / 2) * 6, 6.6, (j - (m - 1) / 2) * 6); };
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), r = rnd(10, 78); brick(-590 + Math.cos(a) * r + 90, -440 + Math.sin(a) * r * 0.7, rnd(0, 3), PAINTS[i % 6], i % 3 ? 4 : 2); } for (let i = 0; i < 9; i++) brick(rnd(480, 660), rnd(-590, -400) - 20, rnd(0, 3), PAINTS[(i * 5) % 6], 2 + (i % 3));
    for (let i = 0; i < 9; i++) { const x = -250 + (i % 5) * 26 + rnd(-10, 10), z = -470 + rnd(-24, 24), t = inside(matt, x, 3.2, z, { ry: rnd(-0.9, 0.9) }), c = [RED, BLUE, GREEN, YELLOW, PLUM, ORANGE][i % 6]; t(cyl(3, 3, 58, 6), c, 0, 0, 0, { rx: Math.PI / 2 }); t(cyl(0.8, 3, 9, 6), PINE, 0, 0, 33.4, { rx: Math.PI / 2 }); t(cyl(0.2, 0.9, 2.6, 6), c, 0, 0, 39, { rx: Math.PI / 2 }); t(cyl(3.1, 3.1, 4, 6), STEEL, 0, 0, -29, { rx: Math.PI / 2 }); }
    wood.push(put(block(112, 1, 80), WHITE, -190, 0.9, -540, { ry: 0.2 }), put(block(112, 1, 80), 0xfff3cf, -120, 1.4, -510, { ry: -0.35 }));
    for (let i = 0; i < 17; i++) matt.push(put(ball(i % 5 ? 3.4 : 5.4, 14), [0x7cc7ec, 0x9fdc8a, 0xffc46a, 0xe88fa6][i % 4], rnd(120, 460), i % 5 ? 3.4 : 5.4, rnd(-130, -70))); // marbles along the books
    for (let i = 0; i < 14; i++) { const t = inside(matt, 180 + (i % 5) * 21 + rnd(-6, 6), 1, -560 + (i / 5 | 0) * 21 + rnd(-6, 6), { ry: rnd(-0.6, 0.6) }), c = i % 3 ? 0x7ab6d8 : 0x8cc06a; t(cushion(18, 2, 18, 0.7), c); t(cyl(4, 4, 2, 14), c, 11, 0, 0); t(cyl(4, 4, 2, 14), c, 0, 0, 11); } // a jigsaw nobody finished
    const rails = (x, z, ry, n) => { const t = inside(wood, x, 0, z, { ry }); t(cushion(24, 5, n * 20, 1.4), PINE, 0, 2.5, 0); for (const s of [-1, 1]) t(block(3, 0.6, n * 20 - 1), 0x9a6a38, s * 6.6, 5.1, 0); }; rails(-650, -70, 0, 4); rails(-650, 12 - 160, 0.02, 4); rails(470, -610, 1.2, 4); rails(400, -582, 1.24, 3);
    for (const [x, z, ry, c] of [[-560, -300, 0.4, YELLOW], [430, -190 - 200, -0.6, PINK]]) { const t = inside(matt, x, 0, z, { ry }); t(cushion(24, 9, 60, 4.4), c, 0, 4.6, 0); t(cushion(24, 9, 30, 4.4), c, 9, 4.6, 32, { ry: 1.1 }); t(cushion(25, 9.6, 12, 4), WHITE, 0, 4.8, -26); } // socks
    for (let i = 0; i < 7; i++) { const t = inside(matt, 640 - (i % 2) * 24, 0, 420 - i * 30, { ry: -1.5 + rnd(-0.3, 0.3) }); t(cyl(6, 6.6, 1.6, 14), 0x4f7a3a, 0, 0.8, 0); t(cyl(3, 3.6, 13, 10), 0x4f7a3a, 0, 9, 0); t(ball(3.4, 10), 0xf2c596, 0, 18, 0); t(cyl(3.6, 4.4, 3, 12), 0x3d5f2c, 0, 20.4, 0); t(cyl(0.7, 0.7, 14, 6), DARK, 3, 12, 4, { rx: 1.2 }); } // tin soldiers on parade by the door
}

export const buildRug = arena => {
    const group = new THREE.Group(), wood = [], matt = [], soft = [];
    group.name = 'toybox:rug';
    floors(group); walls(group, wood, matt, arena); books(wood, matt); comic(group); town(wood, matt); furniture(wood, matt, soft); clutter(wood, matt);
    for (const [parts, look] of [[wood, { roughness: 0.62 }], [matt, { roughness: 0.38, metalness: 0.06, side: THREE.DoubleSide }], [soft, { roughness: 1 }]]) {
        const mesh = new THREE.Mesh(groundShade(bake(parts), 60, 0.7), kitMaterial({ flatShading: false, metalness: 0, ...look }));
        mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
    return { group, blades: null };
};
