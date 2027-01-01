/**
 * The classroom before the first lesson: two desks with their chairs, the teacher's desk, the cabinet of wonders, the skeleton, the abacus and the
 * bench. The shell of the room is in classroomShell.js, what thirty children leave behind in classroomClutter.js, what moves by itself in
 * classroomThings.js and what moves in the mission in classroomModels.js; the solids and the measures all of them follow are in classroomMap.js.
 *
 *   buildClassroom   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * The parts go into the lists of lookKit.js by what they are made of, and one more, `cloth` with a weave. What is not a solid lies flat, hangs on a
 * wall or is on or in something that is one. Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { block, contactShadows, cyl, sheet, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { capture, shiny } from './bathroomShine.js';
import { clutter, volume } from './classroomClutter.js';
import { CLASS, CLASSROOM, DESK, HALL, TEACHER } from './classroomMap.js';
import { PICS, grit, world } from './classroomPaint.js';
import { buildShell } from './classroomShell.js';
import { weave, woodGrain } from './grainKit.js';
import { halves, lists, pictures, piece } from './lookKit.js';

const TAU = Math.PI * 2, BEECH = 0xdcb47e, OAK = 0xb98a58, DARKWOOD = 0x7f5a3a, GREEN = 0x5d8a70, STEEL = 0xb4bcc4, BRASS = 0xc9a052, BONE = 0xf0e6cc, INK = 0x2c2e33, WHITE = 0xf5f2e8;
const RED = 0xc8463a, BLUE = 0x3f6fae, YELLOW = 0xe0a83a, TEAL = 0x3c8c80, PLUM = 0x84589a, COLORS = [RED, BLUE, YELLOW, TEAL, WHITE, PLUM];
const lay = { rx: Math.PI / 2 }, across = { rz: Math.PI / 2 }, both = fn => { for (const s of [-1, 1]) fn(s); };

function desks(L) {
    DESK.at.forEach((x, i) => {
        const t = piece(L, x, 0, DESK.z), top = DESK.y;
        // Three boards glued side by side with a rounded edge, a groove for pencils, an inkwell; the shelf under it full of what should not be there
        for (let k = 0; k < 3; k++) t.w(block(DESK.w - 4, 13, DESK.d / 3 - 0.4), [BEECH, 0xd4aa74, 0xe2bc88][(k + i) % 3], 0, top - 7, (k - 1) * DESK.d / 3); both(s => { t.w(cushion(DESK.w, 14, 9, 4.4), 0xcfa26a, 0, top - 7, s * (DESK.d / 2 - 4)); t.w(cushion(9, 14, DESK.d - 6, 4.4), 0xcfa26a, s * (DESK.w / 2 - 4), top - 7, 0); });
        t.m(cushion(150, 0.8, 7, 0.4), 0x8a6240, 40, top, -66); t.s(new THREE.TorusGeometry(11, 2, 8, 26), BRASS, 128, top + 0.4, -60, lay); t.m(cyl(10, 10, 0.8, 22), 0x24304c, 128, top + 0.2, -60);
        t.w(cushion(DESK.w - 30, 42, 8, 3), BEECH, 0, 167, -60); t.w(cushion(DESK.w - 34, 7, 112, 3), OAK, 0, 153, 4); both(s => t.w(cushion(7, 34, 112, 2), OAK, s * (DESK.w / 2 - 20), 170, 4));
        volume(t, -70, 156.6, 10, 78, 10, 58, COLORS[(i + 1) % 6], 0.1); volume(t, -66, 166.6, 12, 70, 8, 52, COLORS[(i + 3) % 6], -0.12); t.m(cushion(44, 17, 34, 8), i ? 0xd8b070 : 0x9cc0d0, 60, 165, 26); t.m(ball(9, 12), RED, 104, 165, 34); // (a sandwich in its paper, an apple)
        both(s => {
            t.p(tube([[s * 148, 8, 66], [s * 148, 176, 60], [s * 148, 184, 52], [s * 148, 184, -52], [s * 148, 176, -60], [s * 148, 8, -66]], 6, 30, 10), GREEN); t.p(cushion(12, 9, 150, 4), GREEN, s * 148, 7, 0); t.p(cyl(4, 4, 124, 10), GREEN, s * 148, 70, 0, lay); for (const q of [-70, 70]) t.m(cushion(15, 7, 17, 3), INK, s * 148, 3.6, q); for (const q of [-44, 44]) { t.s(cyl(4.4, 4.4, 3, 12), STEEL, s * 148, 187, q); }
            t.s(tube([[s * 158, 176, -8], [s * 168, 172, -4], [s * 170, 160, 0], [s * 163, 155, 2]], 1.8, 12, 7), STEEL); // the hook for a satchel
        }); t.p(cyl(4.6, 4.6, 296, 10), GREEN, 0, 60, 58, across);
        // The chair, of bent plywood on the same steel
        const c = piece(L, x, 0, 170), seat = profile([[-54, 2], [-44, 6], [-10, 3], [30, 4], [50, 9], [54, 6], [50, 1], [30, -4], [-10, -5], [-44, -2]], 112, 2), rest = new THREE.CylinderGeometry(160, 160, 66, 20, 1, true, -0.36, 0.72).translate(0, 0, -160);
        c.w(seat, BEECH, 0, 110, 0, { ry: Math.PI / 2 }); for (const [r, q] of [[0, 57], [-7, 49]]) c.w(rest.clone(), r ? 0xc79a62 : BEECH, 0, 194, q + 0); c.w(cushion(112, 8, 9, 3.6), 0xcfa26a, 0, 227, 49); c.w(cushion(112, 8, 9, 3.6), 0xcfa26a, 0, 161, 49); c.w(cushion(34, 9, 11, 4), 0x6b4a30, 0, 213, 54.5);
        both(s => { c.p(tube([[s * 50, 2, -46], [s * 48, 100, -44], [s * 48, 105, 0], [s * 48, 108, 40], [s * 50, 224, 45]], 4.6, 26, 10), GREEN); c.p(tube([[s * 50, 2, 50], [s * 48, 104, 38]], 4.6, 6, 10), GREEN); for (const q of [-46, 50]) c.m(cyl(6.4, 7, 9, 14), INK, s * 50, 4.6, q); for (const [y, q] of [[208, 40], [180, 40]]) c.s(ball(3.2, 10), STEEL, s * 40, y, q); for (const q of [-30, 24]) c.s(ball(3, 8), STEEL, s * 44, 114.4, q); }); c.p(cyl(3.4, 3.4, 98, 10), GREEN, 0, 40, -46, across); c.p(cyl(3.4, 3.4, 98, 10), GREEN, 0, 62, 45, across);
    });
}

/** The teacher's desk: panels, three locked doors, and on it what a teacher needs before the first lesson. */
function teacher(L) {
    const { x, z, w, d, y } = TEACHER, t = piece(L, x, 0, z);
    for (let k = 0; k < 3; k++) t.w(block(w - 2, 13, d / 3 - 0.4), [0xb48554, OAK, 0xac7d4c][k], 0, y - 7, (k - 1) * d / 3); both(s => { t.w(cushion(w, 14, 9, 4.4), 0xa3754a, 0, y - 7, s * (d / 2 - 4)); t.w(cushion(9, 14, d - 6, 4.4), 0xa3754a, s * (w / 2 - 4), y - 7, 0); });
    t.w(cushion(w - 24, y - 16, 10, 3), DARKWOOD, 0, (y - 14) / 2, d / 2 - 14); both(s => t.w(cushion(12, y - 14, d - 20, 3), DARKWOOD, s * (w / 2 - 16), (y - 14) / 2, 0)); t.w(cushion(w - 14, 12, d - 12, 3), 0x6b4a30, 0, 6, 0); t.w(cushion(w - 24, y - 60, 8, 3), DARKWOOD, 0, 120, -d / 2 + 16);
    for (const k of [-1, 0, 1]) { t.w(cushion(116, 30, 8, 3), OAK, k * 121, y - 33, d / 2 - 8); t.w(cushion(116, y - 70, 7, 3), 0xb08050, k * 121, (y - 44) / 2 - 1, d / 2 - 8); t.w(cushion(86, y - 100, 6, 4), 0x9a6d44, k * 121, (y - 44) / 2 - 1, d / 2 - 5); t.s(cushion(30, 5, 6, 2.4), BRASS, k * 121, y - 33, d / 2 - 1); t.s(cyl(5, 5, 3, 16), BRASS, k * 121 + 46, 100, d / 2 - 3, lay); t.m(cushion(1.6, 5, 1, 0.3), INK, k * 121 + 46, 99, d / 2 - 1); }
    for (let i = 0; i < 6; i++) volume(t, -130 + (i % 2) * 5, y + i * 10.3, 0, 92 - (i % 3) * 5, 10, 72 - (i % 2) * 6, COLORS[(i * 2) % 6], (i % 4) * 0.12 - 0.16); t.stick('diary', 72, 55, -126, y + 62.3, 0, { rx: -Math.PI / 2, rz: 0.1 });
    // An apple for the teacher, a mug of pens, her spectacles, the day's papers
    t.p(lathe([[0, 5], [6, 1], [13, 4], [17, 14], [15.4, 24], [9, 29], [3, 28], [0, 25]], 28), 0xc9382e, -40, y, 28); t.w(cyl(1.2, 1.8, 11, 7), 0x5f4028, -39, y + 31, 28, { rz: -0.2 }); t.m(profile([[0, 0], [9, 5], [18, 0], [9, -4]], 1), 0x74a04c, -38, y + 34, 28, { ry: 0.4, rz: 0.3 }); t.p(ball(3, 8), 0xf0a898, -50, y + 20, 38, { sz: 0.4, sx: 0.7 });
    const m = piece(L, 0, y, z - 26); m.p(lathe([[0, 0], [13, 0], [15, 2], [15, 33], [14, 35], [12.6, 33], [12.6, 5], [0, 4]], 28), 0xf3efe2); m.p(new THREE.TorusGeometry(9, 2.4, 8, 20, 4), 0xf3efe2, -16, 18, 0, { rz: 1.1 }); m.p(cyl(15.2, 15.2, 4, 28), RED, 0, 26, 0); for (let i = 0; i < 5; i++) { const o = { rz: (i - 2) * 0.12, rx: (i % 2 - 0.5) * 0.16 }; m.p(cyl(2.3, 2.3, 50, 9), [RED, BLUE, RED, TEAL, INK][i], (i - 2) * 4, 34, 0, o); m.p(cyl(2.7, 2.7, 13, 9), i % 2 ? WHITE : INK, (i - 2) * 6.6, 56, (i % 2 - 0.5) * 4, o); }
    const g = piece(L, -62, y + 2, z + 48, { ry: 0.3 }); both(s => { g.s(new THREE.TorusGeometry(9, 1.2, 8, 24), INK, s * 11, 0, 0, lay); g.s(tube([[s * 20, 0, 0], [s * 22, 2, -20], [s * 18, 0, -36]], 1, 10, 6), INK); }); g.s(tube([[-3, 0, 0], [0, 2, 0], [3, 0, 0]], 1, 6, 6), INK); t.stick('math', 66, 48, 24, y + 0.8, 30, { rx: -Math.PI / 2, rz: 0.2 }); t.stick('lined', 66, 48, 32, y + 1.3, 26, { rx: -Math.PI / 2, rz: -0.14 });
    // What the Globe turns on: a turned foot, a brass arc with its degrees
    const [gx, gy, gz] = CLASS.globe, f = piece(L, gx, y, gz); f.w(lathe([[0, 0], [52, 0], [55, 3], [54, 7], [44, 10], [40, 13], [24, 15], [13, 19], [10, 25], [12, 28], [0, 29]], 40), DARKWOOD); f.s(new THREE.TorusGeometry(53, 1.4, 6, 44), BRASS, 0, 8, 0, lay); f.s(cyl(6, 7, 16, 16), BRASS, 8, 24, 0); f.s(new THREE.TorusGeometry(99, 4.2, 12, 56, Math.PI), BRASS, 0, gy - y, 0, { rz: -Math.PI / 2 - 0.41 - Math.PI / 9 }); for (let i = 1; i < 18; i++) { const a = -Math.PI / 2 - 0.41 - Math.PI / 9 + i * Math.PI / 18; f.m(block(5, 0.9, 2), INK, Math.cos(a) * 99, gy - y + Math.sin(a) * 99, 4.2, { rz: a }); }
}

/** The cabinet of wonders: jars with labels, minerals, shells, a skull of a bird, behind glass; the fish tank's place is the lowest shelf (classroomThings.js). */
function cabinet(L) {
    const t = piece(L, -568, 0, -200, { ry: Math.PI / 2 }); t.w(cushion(250, 100, 82, 4), DARKWOOD, 0, 50, 0); both(s => { t.w(cushion(12, 250, 82, 3), DARKWOOD, s * 119, 225, 0); t.w(cushion(106, 78, 6, 3), OAK, s * 58, 53, 40); t.w(cushion(80, 54, 5, 4), 0xa3754a, s * 58, 53, 43); t.w(cushion(8, 236, 8, 3), 0x94683f, s * 115, 222, 41); }); t.w(cushion(256, 14, 88, 4), 0x94683f, 0, 343, 0); t.w(cushion(248, 6, 85, 2), DARKWOOD, 0, 333, 0); t.w(cushion(254, 10, 88, 3), 0x6b4a30, 0, 6, 0); t.w(block(226, 244, 6), 0x9a7348, 0, 222, -37); for (const v of [180, 260]) { t.w(cushion(226, 7, 74, 2), OAK, 0, v, 0); t.w(cushion(226, 9, 4, 1.4), 0x94683f, 0, v, 37); }
    both(s => { t.s(ball(4.6, 12), BRASS, s * 10, 58, 47); t.s(cyl(6, 6, 1.6, 16), BRASS, s * 10, 58, 45.4, lay); for (const y of [28, 80]) t.s(cyl(2.6, 2.6, 13, 8), BRASS, s * 112, y, 43); });
    const jar = (x, y, fill, tone, name) => { t.g(lathe([[0, 0], [15, 0], [16.4, 3], [16.4, 36], [12, 42], [12, 45]], 24), 0xdcecec, x, y, 4); t.m(cyl(14.4, 14.4, 30 * fill, 20), tone, x, y + 2 + 15 * fill, 4); t.w(cyl(12.6, 11.6, 9, 18), 0xc49a6a, x, y + 47, 4); t.stick(name, 26, 12, x, y + 20, 20.8, { bend: 16.8 }); };
    jar(-88, 184, 0.9, 0x33508e, 'ink'); jar(-46, 184, 0.7, 0xb0714a, 'beans'); jar(88, 184, 0.8, 0xe2c88a, 'sand'); jar(-10, 264, 0.85, 0x7fae5c, 'slime'); jar(-56, 264, 0.6, 0x8a7a44, 'seeds'); jar(88, 264, 0.9, 0xc8d48a, 'newt'); t.m(tube([[84, 270, 12], [90, 282, 14], [85, 292, 13], [91, 300, 14]], 3, 14, 8), 0x4f7a3c);
    const gem = (x, y, c, n, s) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = i ? 9 * s : 0, h = (i ? 17 + (i * 7) % 11 : 34) * s; t.p(new THREE.CylinderGeometry(4.6 * s, 6 * s, h, 6), c, x + Math.cos(a) * q, y + h / 2, 4 + Math.sin(a) * q, { rz: -Math.cos(a) * 0.3 * (i ? 1 : 0), rx: Math.sin(a) * 0.3 * (i ? 1 : 0) }); t.p(new THREE.ConeGeometry(4.6 * s, 9 * s, 6), c, x + Math.cos(a) * q * 1.4 + Math.cos(a) * (i ? h * 0.12 : 0), y + h + 3.6 * s, 4 + Math.sin(a) * q * 1.4 + Math.sin(a) * (i ? h * 0.12 : 0), { rz: -Math.cos(a) * 0.3 * (i ? 1 : 0), rx: Math.sin(a) * 0.3 * (i ? 1 : 0) }); } t.m(new THREE.IcosahedronGeometry(15 * s, 1), 0x7c7670, x, y + 3, 4, { sy: 0.4 }); };
    gem(2, 184, 0xa078c4, 7, 1); gem(44, 184, 0x74b8a4, 5, 0.85); gem(-92, 264, 0xe29aa4, 6, 0.8);
    const shell = []; for (let i = 0; i <= 60; i++) { const a = i * 0.34, q = 1.2 + i * 0.27; shell.push([44 + Math.cos(a) * q, 285 + Math.sin(a) * q, 6]); } t.p(tube(shell, 5, 110, 9), 0xe4c49c); for (let i = 20; i < 60; i += 2) { const [a, b, c] = shell[i]; t.m(cushion(1.2, 9, 11, 0.5), 0xb07a52, a, b, c, { rz: i * 0.34 + Math.PI / 2 }); } // an ammonite
    // The owl on top, stuffed long ago; somebody gave her a party hat
    const o = piece(L, -568, 350, -230, { ry: Math.PI / 2 }), BROWN = 0x8f6c49, PALE = 0xdcc49a; o.w(lathe([[0, 0], [30, 0], [31, 3], [28, 7], [0, 7]], 28), DARKWOOD, 0, -1, 0); o.m(ball(24, 22), BROWN, 0, 31, 0, { sy: 1.25 }); o.m(ball(19.5, 22), 0x9c7a54, 0, 64, 3); o.m(ball(16, 18), PALE, 0, 27, 10.4, { sy: 1.3 });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - r % 2; i++) o.m(ball(3.6, 8), 0xb08a5c, (i - 2 + (r % 2) / 2) * 5.6, 38 - r * 7, 25.6 - Math.abs(i - 2 + (r % 2) / 2) * 1.8 - r * 0.6, { sz: 0.4, sy: 1.2 });
    both(s => { o.m(cyl(9.8, 10.4, 3, 22), PALE, s * 8, 66, 19, { rx: Math.PI / 2, ry: s * 0.24, order: 'YXZ' }); for (let k = 0; k < 14; k++) o.m(cushion(1, 4, 0.8, 0.3), 0xa8845c, s * 8 + Math.sin(k * TAU / 14) * 8, 66 + Math.cos(k * TAU / 14) * 8, 21, { rz: -k * TAU / 14 }); o.p(ball(5.4, 18), 0xe8a830, s * 8, 66, 20.6, { sz: 0.6 }); o.p(ball(3, 14), 0x16120e, s * 8, 66, 23, { sz: 0.6 }); o.p(ball(0.9, 6), 0xffffff, s * 8 + 1.2, 67.6, 25); o.m(new THREE.ConeGeometry(4.6, 15, 8), 0x7a5a3a, s * 12, 83, 1, { rz: -s * 0.4 }); for (let k = 0; k < 4; k++) o.m(ball(9, 12), k % 2 ? 0x7c5c3e : 0x6d5034, s * (21 + k * 0.4), 42 - k * 9, -2 - k * 2.4, { sx: 0.4, sy: 1.3, rz: s * 0.1 }); for (const q of [-4, 0, 4]) o.p(cushion(3, 3, 9, 1.4), 0xd8a84a, s * 9 + q, 8, 13); });
    o.p(new THREE.ConeGeometry(3, 9, 10), 0x3a3632, 0, 60, 24, { rx: 2.3 }); o.p(new THREE.ConeGeometry(10.5, 26, 24), 0xd8566a, 4, 93, 1, { rz: -0.16 }); for (let k = 0; k < 9; k++) o.p(ball(1.6, 7), [0xf4dc86, 0xaed6ec, 0xffffff][k % 3], 4 + Math.cos(k * 2.4) * (8.6 - k * 0.6), 84 + k * 2.2, 1 + Math.sin(k * 2.4) * (8.6 - k * 0.6)); o.m(ball(4, 10), WHITE, 6.2, 107, 1);
}

/** Pan Kostek, the skeleton, but for his skull, which looks about (classroomThings.js). */
function bones(L) {
    const [x, z] = [520, -440], t = piece(L, x, 0, z, { ry: -0.6 }), B = BONE, D = 0xdccfae, b = (geo, dx, dy, dz, o, c = B) => t.m(geo, c, dx, dy, dz, o), long = (p, q, r, n = 12) => { b(tube([p, p.map((v, i) => (v + q[i]) / 2 + (i === 2 ? 1.4 : 0)), q], r, n, 9), 0, 0, 0); for (const e of [p, q]) for (const k of [-1, 1]) b(ball(r * 1.5, 10), e[0] + k * r * 0.7, e[1], e[2]); };
    t.w(lathe([[0, 0], [58, 0], [60, 4], [56, 9], [46, 11], [0, 12]], 40), 0x4a3a2e); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; t.s(ball(6, 12), INK, Math.cos(a) * 50, 4, Math.sin(a) * 50); } t.s(cyl(4, 4, 372, 14), STEEL, 0, 194, -18); t.s(cushion(8, 6, 16, 2), STEEL, 0, 338, -13);
    for (let k = 0; k < 17; k++) { const y = 222 + k * 8.6, q = -8 - 3 * Math.sin(k * 0.36); b(cyl(6.6 - k * 0.1, 7 - k * 0.1, 5.6, 14), 0, y, q); b(cushion(3, 3.4, 10, 1.4), 0, y - 1, q - 7, {}, D); both(s => b(cushion(8, 2.6, 4, 1.2), s * 8, y, q - 2, {}, D)); }
    b(profile([[-6, 0], [6, 0], [8, -14], [5, -22], [6, -48], [0, -60], [-6, -48], [-5, -22], [-8, -14]], 3.4, 1), 0, 332, 20, { rx: -0.1 });
    both(s => {
        for (let k = 0; k < 9; k++) { const wide = [21, 28, 33, 36, 37, 37, 35, 31, 26][k], y = 334 - k * 11.4, front = k < 7; b(tube(front ? [[0, y, -12], [s * wide * 0.7, y + 1, -14], [s * wide, y - 5, 0], [s * wide * 0.74, y - 13, 15], [s * 5, y - 12 + (k > 4 ? (k - 4) * 4 : 0), 21]] : [[0, y, -12], [s * wide * 0.7, y, -13], [s * wide, y - 7, 0], [s * wide * 0.8, y - 14, 12]], 2.5, 18, 7), 0, 0, 0, {}, k % 2 ? B : 0xe8dcc0); }
        b(tube([[s * 3, 338, 16], [s * 20, 343, 12], [s * 39, 340, -2]], 3, 12, 8), 0, 0, 0); b(profile([[0, 0], [26, 4], [22, -14], [6, -40]], 3, 1), s * 14, 336, -17, { ry: s < 0 ? Math.PI : 0 }, D);
        long([s * 41, 334, -3], [s * 47, 262, -5], 4); long([s * 47, 254, -5], [s * 43, 194, 6], 2.6); long([s * 51, 254, -7], [s * 49, 194, 4], 2.4); b(cushion(12, 9, 7, 3), s * 46, 186, 7); for (let f = 0; f < 5; f++) { const u = s * 46 + (f - 2) * 3.4, l = [16, 26, 29, 27, 22][f]; b(tube([[u, 182, 7], [u + (f - 2) * 0.9, 182 - l * 0.55, 10], [u + (f - 2) * 0.6, 182 - l, 8]], 1.6, 8, 6), 0, 0, 0); }
        b(hip(s), 0, 0, 0); long([s * 17, 206, 2], [s * 20, 118, 4], 5); b(ball(7, 12), s * 20, 112, 9, { sz: 0.7 }); long([s * 18, 104, 2], [s * 17, 32, 0], 4); long([s * 25, 102, 0], [s * 23, 32, -2], 2.4); b(ball(6, 12), s * 18, 24, -7); for (let f = 0; f < 5; f++) b(tube([[s * 17 + (f - 2) * 2, 26, 4], [s * 18 + (f - 2) * 3.4, 20, 18], [s * 18 + (f - 2) * 4, 15, 28 - Math.abs(f - 1.5) * 2]], 2, 8, 6), 0, 0, 0);
    });
    b(cushion(18, 26, 9, 5), 0, 214, -10, {}, D);
    // His scarf in the colours of the class
    const f = piece({ ...L, matt: L.cloth }, x, 0, z, { ry: -0.6 }); f.m(new THREE.TorusGeometry(15, 7.4, 12, 30), RED, 0, 350, -1, { rx: Math.PI / 2 + 0.1 }); for (let i = 0; i < 9; i++) f.m(cushion(17, 8.4, 6.4, 3), i % 2 ? 0xf0e2c0 : RED, 12 + i * 0.7, 338 - i * 8, 25 - Math.sin(i * 0.4) * 2, { rz: 0.09 }); for (let i = 0; i < 6; i++) f.m(cyl(0.9, 0.9, 11, 5), RED, 12 + i * 2.8, 264, 24, { rz: 0.09 }); f.m(cushion(16, 44, 6, 3), RED, -13, 322, 21, { rz: -0.12 });
}
/** Half of the pelvis: a bowl's wing with a hole in it. */
function hip(s) { const g = new THREE.TorusGeometry(15, 5.4, 9, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 + Math.max(0, y) * 0.024)); p.setY(i, y * (y > 0 ? 1.4 : 0.9)); } g.computeVertexNormals(); return g.rotateY(s * 0.6).translate(s * 17, 212, 1); }

function abacus(L) {
    const t = piece(L, -520, 0, 410, { ry: Math.PI / 2 }); both(s => { t.w(cushion(13, 226, 18, 4), OAK, s * 78, 113, 0); t.w(cushion(16, 11, 44, 4), 0xa3754a, s * 78, 6, 0); t.w(ball(9, 14), RED, s * 78, 231, 0); for (const y of [40, 206]) t.s(ball(2.6, 8), BRASS, s * 78, y, 10); }); for (const v of [20, 222]) t.w(cushion(166, 13, 18, 4), OAK, 0, v, 0); for (let i = 0; i < 6; i++) t.m(cushion(9, 5, 1, 0.4), 0xf4dc86, (i - 2.5) * 22, 222, 9.4, { rz: i % 2 ? 0.7 : -0.7 });
    for (let r = 0; r < 8; r++) { t.s(cyl(1.8, 1.8, 150, 7), STEEL, 0, 42 + r * 23, 0, across); for (let k = 0; k < 10; k++) { const x = k < (r * 3) % 9 ? -64 + k * 11.6 : -38 + k * 11.6; t.p(lathe([[2, -5.2], [6, -4.6], [8.8, -1.4], [8.8, 1.4], [6, 4.6], [2, 5.2]], 16), k < 5 ? COLORS[r % 4] : [0xe88a7c, 0x86acd8, 0xf0d08a, 0x86bcb0][r % 4], x, 42 + r * 23, 0, across); } }
}
function bench(L) {
    for (let i = 0; i < 3; i++) piece(L, -60, 79, 474 + i * 20).w(cushion(520, 10, 17, 4), [BEECH, 0xd0a670, 0xe2bc88][i]); for (const x of [-290, -60, 170]) { const t = piece(L, x, 0, 494); t.p(tube([[0, 2, -24], [0, 68, -22], [0, 73, -14], [0, 73, 14], [0, 68, 22], [0, 2, 24]], 5, 24, 10), GREEN); t.p(cyl(3, 3, 44, 8), GREEN, 0, 26, 0, lay); for (const q of [-24, 24]) t.m(cyl(7, 8, 6, 14), INK, 0, 3, q); for (const q of [-20, 0, 20]) t.s(ball(3, 8), STEEL, 0, 84, q, { sy: 0.4 }); }
}

export const buildClassroom = arena => {
    const group = new THREE.Group(), L = lists(); group.name = 'toybox:classroom';
    const { dazzle } = buildShell(group, L); desks(L); teacher(L); cabinet(L); bones(L); abacus(L); bench(L); clutter(L);
    const sides = { side: THREE.DoubleSide }, plain = map => { map.colorSpace = THREE.NoColorSpace; return map; }, kit = o => kitMaterial({ flatShading: false, ...sides, ...o });
    group.add(...halves(L.wood, new THREE.MeshLambertMaterial({ map: plain(woodGrain()), vertexColors: true, ...sides }), 130), ...halves(L.matt, new THREE.MeshLambertMaterial({ map: grit(), vertexColors: true, ...sides }), 60), ...halves(L.cloth, new THREE.MeshLambertMaterial({ map: plain(weave()), vertexColors: true, ...sides }), 44),
        ...halves(L.paint, shiny(kit({ roughness: 0.32, metalness: 0 }), 0.34), 1), ...halves(L.metal, shiny(kit({ roughness: 0.28, metalness: quality().detail ? 0.85 : 0.2 }), 1.15), 1));
    const glass = halves(L.glass, shiny(kit({ roughness: 0.06, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false }), 0.9), 1, false), lamp = halves(L.lamp, new THREE.MeshBasicMaterial({ vertexColors: true }), 1, false); for (const m of glass) m.renderOrder = 3;
    group.add(sheet(420, 230, new THREE.MeshLambertMaterial({ map: world() }), 250, 385, HALL.z - 4, { rx: 0, ry: Math.PI }));
    group.add(...glass, ...lamp, pictures(L.flat, PICS), contactShadows(arena.solids));
    capture(group, CLASSROOM.sky, dazzle, [], { from: [0, 330, 0], sharp: false });
    return { group, blades: null };
};
