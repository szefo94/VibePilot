/**
 * The Bedroom's desk, chair, bed and ceiling fan (./look.js draws the rest).
 *
 *   drawDesk, drawChair, drawBed, drawLamp(arena, out)   push what the pieces are made of: out.parts (lit), out.cloth (fabric),
 *                                                   out.lights (shining), out.glow (their light: roomKit.js glows); with
 *                                                   out.fans the PC's fans are left without blades and their middles listed there
 *   bladesMesh(fan)      the fan's blades about its centre, the first along +z
 *   screenOf(arena)      the monitor's picture: { x, y, z, w, h }, y from the floor
 *   FURNITURE            the ids of the solids drawn here, for look.js to leave alone
 *
 * Every measure is taken from the arena's own solids, so each piece fills what the collision engine tests, in the
 * multiplayer room (sim/bedroom.js) and in the Toybox's, whose armrests, castors, keyboard and monitor have solids closer
 * to life (toybox/places.js). The furniture stands about a fifth larger than the room's 330 units a metre: at that scale
 * (400 a metre) a seat is 24 deep in upholstery, a castor 36 across, a key 9, a mug 38 high.
 * Every y is measured from the floor. The bed stands with its long side to the wall: the pillows are at its west end.
 */
import { bake, profile } from '../../core/meshkit.js';
import { ball, block, cloth, cushion, cyl, inside, mix, noise, put, tube } from '../roomKit.js';

const TAU = Math.PI * 2;
const PINK = 0xff3d9a, CYAN = 0x2fe0ff, VIOLET = 0x8a5cff, LIME = 0x9dff5a, AMBER = 0xffb648;
const LEATHER = 0x41434f, PLASTIC = 0x2b2c36, METAL = 0x9aa1ae, CHROME = 0xc9ced8, RED = 0xd23b46, CREAM = 0xf0e6d6, WHITE = 0xf3f3f0, OAK = 0xa87a50, WALNUT = 0x7a5138;
export const FURNITURE = /^(desk\.top|keyboard|mouse|monitor|monitor\.stand|headphones|desk\.lamp|bed\..*|chair\..*|chandelier\..*|fan\.lamp)$/;

const find = (arena, id) => arena.solids.find(s => s.id === id);
const mid = (s, k) => (s.min[k] + s.max[k]) / 2, size = (s, k) => s.max[k] - s.min[k];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const up = 50; // the solids' y is the world's, ours the floor's

// --- The chair ----------------------------------------------------------------------------------------------------------
/** A castor: two wheels on an axle under a hood, trailing behind its stem. */
function castor(out, x, z, r, ry, top) {
    const at = inside(out, x, r, z, { ry });
    for (const s of [-1, 1]) at(cyl(r, r, r * 0.55, 14), 0x34353f, s * r * 0.48, 0, 0, { rz: Math.PI / 2 }), at(cyl(r * 0.55, r * 0.55, r * 0.6, 12), METAL, s * r * 0.48, 0, 0, { rz: Math.PI / 2 }), at(cyl(r * 0.2, r * 0.2, r * 0.66, 8), PLASTIC, s * r * 0.48, 0, 0, { rz: Math.PI / 2 });
    at(new THREE.CylinderGeometry(r * 1.1, r * 1.1, r * 0.5, 14, 1, false, -0.6, 2.4), PLASTIC, 0, 0, 0, { rz: Math.PI / 2 });
    if (top > r * 1.6) at(cyl(r * 0.24, r * 0.24, top - r, 8), CHROME, 0, (top - r) / 2, 0);
}
export function drawChair(arena, { parts }) {
    const column = find(arena, 'chair.column'), seat = find(arena, 'chair.seat'), back = find(arena, 'chair.back');
    if (!column || !seat || !back) return;
    const { cx, cz } = column, sy = seat.min[1] + up, armY = find(arena, 'chair.arm.0').c[1] + up;
    // Base: five tapering arms from a hub, a castor under each end
    for (const s of arena.solids) if (s.id.startsWith('chair.arm.')) {
        const at = inside(parts, s.c[0], armY, s.c[2], { ry: s.yaw }), h = s.half[1], l = s.half[2];
        at(profile([[-l, -h], [l * 0.92, -h * 0.35], [l, 0], [l * 0.96, h * 0.55], [l * 0.7, h * 0.8], [-l, h * 1.25]], s.half[0] * 1.5, 2), 0x4b4d5a, 0, 0, 0, { ry: -Math.PI / 2 });
    }
    for (const s of arena.solids) if (s.id.startsWith('chair.wheel')) castor(parts, s.c[0], s.c[2], s.r * 0.92, Math.atan2(s.c[0] - cx, s.c[2] - cz) + 0.5 + s.c[0] * 0.01, armY);
    parts.push(put(cyl(24, 31, 26, 20), 0x4b4d5a, cx, armY + 2, cz), put(cyl(25, 25, 3, 20), RED, cx, armY + 14, cz));
    // Gas lift: a cover in three sleeves, the piston, the tilt mechanism with its levers
    const reach = sy - armY; [[13.5, 0.2, 0.36], [12, 0.42, 0.24], [10.5, 0.6, 0.18]].forEach(([r, k, h]) => parts.push(put(cyl(r - 0.6, r, reach * h, 18), PLASTIC, cx, armY + reach * k, cz)));
    parts.push(put(cyl(7, 7, reach * 0.4, 14), CHROME, cx, sy - reach * 0.2, cz), put(cushion(74, 15, 100, 5), PLASTIC, cx, sy - 6, cz), put(cyl(11, 11, 22, 14), 0x4b4d5a, cx, sy - 7, cz + 56, { rx: Math.PI / 2 }));
    parts.push(put(tube([[cx + 34, sy - 7, cz + 12], [cx + 78, sy - 9, cz + 16], [cx + 98, sy - 5, cz + 18]], 2.6), METAL, 0, 0, 0), put(cushion(20, 4, 11, 2), PLASTIC, cx + 104, sy - 4, cz + 18));

    // Seat: a tray, three quilted cushions between two bolsters, piping along the seams
    const W = size(seat, 0), D = size(seat, 2);
    parts.push(put(cushion(W * 0.94, 13, D * 0.94, 6), PLASTIC, cx, sy + 6, cz));
    for (let i = 0; i < 3; i++) parts.push(put(cushion(W * 0.6, 25, D * 0.325, 9, 3.5), i === 1 ? 0x4a4c5a : LEATHER, cx, sy + 19, cz + (i - 1) * D * 0.318));
    parts.push(put(cyl(12, 12, W * 0.58, 16), LEATHER, cx, sy + 17, cz + D * 0.47, { rz: Math.PI / 2 }));
    for (const s of [-1, 1]) {
        parts.push(put(cushion(W * 0.19, 33, D * 0.95, 14, 3), LEATHER, cx + s * W * 0.395, sy + 20, cz, { rz: s * 0.12 }), put(cushion(W * 0.085, 6, D * 0.8, 3), RED, cx + s * W * 0.4, sy + 38, cz, { rz: s * 0.12 }));
        parts.push(put(tube([[cx + s * W * 0.303, sy + 30, cz - D * 0.44], [cx + s * W * 0.303, sy + 32, cz], [cx + s * W * 0.303, sy + 26, cz + D * 0.47]], 1.3, 12, 5), RED, 0, 0, 0));
    }

    // Back: a moulded shell, a quilted middle, wings at the ribs and the shoulders, two belt slots, cushions on straps
    const y0 = back.min[1] + up, H = size(back, 1), bz = mid(back, 2), T = size(back, 2), at = inside(parts, mid(back, 0), y0, bz);
    const outline = [[-70, 4], [70, 4], [92, 34], [97, 96], [90, 150], [96, 186], [84, 212], [66, 226], [56, 252], [40, 259], [-40, 259], [-56, 252], [-66, 226], [-84, 212], [-96, 186], [-90, 150], [-97, 96], [-92, 34]].map(([x, y]) => [x * W / 200, y * H / 260]);
    at(profile(outline, T * 0.4, 3), PLASTIC, 0, 0, -T * 0.2);
    at(profile(outline.map(([x, y]) => [x * 0.93, (y - H / 2) * 0.95 + H / 2]), T * 0.4, 4), LEATHER, 0, 0, T * 0.1);
    for (let i = 0; i < 4; i++) at(cushion(92, 40, 13, 6), i % 2 ? 0x4a4c5a : LEATHER, 0, 44 + i * 41.5, T * 0.36, {});
    for (const s of [-1, 1]) {
        at(cushion(30, 122, 22, 10), LEATHER, s * 73, 84, T * 0.4, { ry: -s * 0.42 }); at(cushion(9, 106, 6, 3), RED, s * 76, 84, T * 0.4 + 11, { ry: -s * 0.42 });
        at(cushion(32, 52, 20, 9), LEATHER, s * 72, 178, T * 0.38, { ry: -s * 0.38, rz: s * 0.2 }); at(cushion(9, 42, 6, 3), RED, s * 74, 178, T * 0.38 + 10, { ry: -s * 0.38, rz: s * 0.2 });
        at(tube([[s * 48, 26, T * 0.52], [s * 50, 110, T * 0.54], [s * 48, 192, T * 0.52]], 1.3, 12, 5), RED);
        // The belt slots, framed on both faces
        for (const f of [-1, 1]) at(new THREE.TorusGeometry(11, 2.6, 7, 20), RED, s * 30, 214, f > 0 ? T * 0.36 : -T * 0.48, { sx: 1.35, sy: 0.7 }), at(cyl(11, 11, 1.4, 18), 0x101117, s * 30, 214, f > 0 ? T * 0.35 : -T * 0.46, { rx: Math.PI / 2, sx: 1.35, sz: 0.7 });
        // The recliner's covers and brackets at the seat
        at(cyl(17, 17, 9, 20), PLASTIC, s * 91, 14, 8, { rz: Math.PI / 2 }); at(cyl(8, 8, 11, 16), METAL, s * 91, 14, 8, { rz: Math.PI / 2 });
        // Rear: piping, and the straps of the cushions
        at(tube([[s * 58, 20, -T * 0.5], [s * 76, 60, -T * 0.5], [s * 76, 140, -T * 0.5], [s * 60, 200, -T * 0.5]], 1.6, 16, 5), RED);
        at(box(5, 128, 1.6), 0x15161c, s * 30, 144, -T * 0.5);
    }
    at(cushion(78, 32, 17, 8, 0), RED, 0, 238, T * 0.42, {}); at(cushion(40, 9, 3, 1.4), CREAM, 0, 238, T * 0.42 + 8.6);
    at(cushion(104, 42, 19, 9), RED, 0, 48, T * 0.55, { rx: -0.08 }); at(cushion(46, 10, 3, 1.4), CREAM, 0, 49, T * 0.55 + 9.6, { rx: -0.08 });
    at(cushion(62, 15, 2.4, 1), CREAM, 0, 238, -T * 0.5); at(profile([[-24, 0], [0, 26], [24, 0], [14, 0], [0, 14], [-14, 0]], 2), RED, 0, 160, -T * 0.52); // a chevron for a badge
    at(cyl(5, 5, 16, 10), PLASTIC, 101, 4, 26, { rz: Math.PI / 2 - 0.3 });

    // Armrests: a bracket from under the seat, a sleeve with its height button, a soft pad
    for (const [side, s] of [['w', -1], ['e', 1]]) {
        const pad = find(arena, `chair.armrest.${side}`), post = find(arena, `chair.armpost.${side}`);
        if (!pad || !post) continue;
        const px = mid(pad, 0), pz = mid(pad, 2), top = pad.max[1] + up, h = Math.min(14, size(pad, 1)), qx = mid(post, 0), qz = mid(post, 2), low = post.min[1] + up, tall = top - h - low;
        parts.push(put(cushion(Math.max(30, size(pad, 0)), h, size(pad, 2), 6, 1.5), 0x33343f, px, top - h / 2, pz), put(cushion(Math.max(26, size(pad, 0) - 6), 4, size(pad, 2) * 0.8, 2), PLASTIC, px, top - h - 1.5, pz));
        parts.push(put(cushion(17, tall * 0.62, 36, 4), PLASTIC, qx, low + tall * 0.31, qz), put(block(10, tall * 0.5, 25), METAL, qx, low + tall * 0.75, qz), put(cushion(4, 9, 11, 1.6), RED, qx + s * 9, low + tall * 0.5, qz));
        parts.push(put(block(Math.abs(qx - cx) - 24, 7, 30), 0x4b4d5a, (qx + cx + s * 24) / 2, sy - 2, qz));
        if (low > sy + 12) parts.push(put(block(9, low - sy + 4, 30), 0x4b4d5a, qx, (low + sy) / 2, qz));
    }
}

// --- The desk -----------------------------------------------------------------------------------------------------------
/** The monitor's panel within its solid: all of it where the stand is a solid of its own, else wide and on a stand below. */
export function screenOf(arena) {
    const m = find(arena, 'monitor');
    if (!m) return null;
    const w = size(m, 0), full = size(m, 1), h = find(arena, 'monitor.stand') ? full : Math.min(full, w * 0.62);
    return { x: mid(m, 0), y: m.max[1] + up - h / 2, z: m.min[2] - 0.4, w: w - 7, h: h - 9 };
}
function drawMonitor(arena, { parts, lights, glow }, deskY) {
    const s = screenOf(arena);
    if (!s) return;
    const w = s.w + 7, h = s.h + 9, low = s.y - h / 2, at = inside(parts, s.x, s.y, s.z);
    at(cushion(w, h, 9, 3), PLASTIC, 0, -1, 5); at(cushion(w * 0.66, h * 0.62, 16, 7), 0x3a3b47, 0, -2, 14); at(box(w - 6, 1, 1), 0x4b4d5a, 0, -h / 2 + 5, 0.2);
    at(cushion(17, 9, 9, 3), PLASTIC, 0, h / 2 + 3, 4); at(cyl(2.6, 2.6, 2, 12), 0x6fa8d8, 0, h / 2 + 3, -0.8, { rx: Math.PI / 2 }); // a webcam
    at(box(15, 15, 0.6), 0xffe25a, w / 2 - 12, -h / 2 + 2, -0.6, { rz: 0.09 }); at(box(15, 15, 0.6), 0xff9ac4, w / 2 - 29, -h / 2 - 1, -0.6, { rz: -0.06 }); // notes
    // Stand: a foot with two toes, a neck with a cable hole
    parts.push(put(block(20, low - deskY + h * 0.4, 7), METAL, s.x, (deskY + low + h * 0.4) / 2, s.z + 18), put(cyl(5, 5, 8, 14), PLASTIC, s.x, deskY + 22, s.z + 18, { rx: Math.PI / 2 }), put(cushion(52, 5, 32, 2), METAL, s.x, deskY + 2.5, s.z + 12));
    for (const k of [-1, 1]) parts.push(put(cushion(12, 4.4, 74, 2), METAL, s.x + k * 36, deskY + 2.4, s.z - 12, { ry: k * 0.62 }));
    lights.push(put(box(4, 1.6, 1), LIME, s.x + w / 2 - 50, low + 2.6, s.z - 0.4));
    glow.push({ at: [s.x, deskY + 2.4, s.z - 60], w: w * 2, h: 220, color: CYAN, k: 0.36, rx: -Math.PI / 2 }, { at: [s.x, s.y + 10, 822], w: w * 2.6, h: 400, color: PINK, k: 0.5, ry: Math.PI });
}
/** Keys in rows of one pitch, wide ones where they belong, over a plate that shines in every colour between them. */
function drawKeyboard(k, { parts, lights }) {
    const w = size(k, 0), d = size(k, 2), z0 = k.min[2], y = k.min[1] + up, pitch = (d - 5) / 5.3, n = Math.floor((w - 7) / pitch), left = k.max[0] - (w - n * pitch) / 2; // (who sits here looks north: their left is +x)
    parts.push(put(cushion(w, 6, d, 2.4), 0x3c3e4b, mid(k, 0), y + 3, mid(k, 2)));
    for (let i = 0; i < n; i++) lights.push(put(box(pitch, 0.8, d - 6), new THREE.Color().setHSL(i / n * 0.85, 0.95, 0.52), left - (i + 0.5) * pitch, y + 6, mid(k, 2)));
    // From the back (north, the function row) to the front: lengths of the keys in units, the rest of a row single ones
    const rows = [[1, 0.5], [1], [1.5], [1.75], [1.25, 1.25, 1.25, 6]];
    rows.forEach((first, r) => {
        const z = z0 + d - 3 - (r + (r ? 0.8 : 0.5)) * pitch; let u = 0;
        for (let i = 0; u < n - 0.01; i++) {
            const len = Math.min(first[i] ?? 1, n - u), gap = r === 0 && i === 1;
            if (!gap) parts.push(put(box(len * pitch - 1.5, 3.4, pitch - 1.5), i === 0 && r === 0 ? RED : r > 0 && (i === 0 || u > n - 4) ? 0x565a6c : 0x2f313c, left - (u + len / 2) * pitch, y + 8, z));
            u += len;
        }
    });
    parts.push(put(tube([[mid(k, 0) + 30, y + 3, z0 + d - 1], [mid(k, 0) + 40, y + 2, z0 + d + 14], [mid(k, 0) + 22, y + 2, z0 + d + 36]], 1.3, 12, 5), 0x15161c, 0, 0, 0));
}
function drawMouse(m, { parts, lights }) {
    const w = size(m, 0) * 0.92, d = size(m, 2) * 0.96, h = size(m, 1), x = mid(m, 0), y = m.min[1] + up, z = mid(m, 2);
    parts.push(put(ball(1, 22), WHITE, x, y + h * 0.18, z + d * 0.02, { sx: w / 2, sy: h * 0.8, sz: d / 2 }), put(cushion(w * 0.96, 3, d * 0.9, 1.4), PLASTIC, x, y + 1.5, z), put(box(0.8, h * 0.4, d * 0.4), PLASTIC, x, y + h * 0.77, z - d * 0.24, { rx: -0.42 }));
    lights.push(put(cyl(2.6, 2.6, 2.4, 12), PINK, x, y + h * 0.78, z - d * 0.2, { rz: Math.PI / 2 }));
}
function drawPc(p, { parts, lights, glow, fans }) {
    const x0 = p.min[0], x1 = p.max[0], z0 = p.min[2], z1 = p.max[2], H = size(p, 1), cx = mid(p, 0), cz = mid(p, 2), D = z1 - z0;
    for (const x of [x0 + 14, x1 - 14]) for (const z of [z0 + 18, z1 - 18]) parts.push(put(cyl(8, 9, 5, 12), METAL, x, 2.5, z));
    // Front: a mesh with three lit fans behind it; on top a vent, the button and the sockets
    for (let i = 0; i < 3; i++) {
        const y = 38 + i * 60;
        lights.push(put(new THREE.TorusGeometry(25, 2.4, 5, 26), [PINK, VIOLET, CYAN][i], cx, y, z0 - 1));
        parts.push(put(cyl(7, 7, 2, 14), 0x4b4d5a, cx, y, z0 - 1, { rx: Math.PI / 2 }));
        if (fans) fans.push([cx, y, z0 - 1]); // their blades are the caller's, to be turned
        else for (let b = 0; b < 7; b++) { const a = b * TAU / 7; parts.push(put(box(7, 17, 1), 0x565a6c, cx + Math.sin(a) * 14.5, y + Math.cos(a) * 14.5, z0 - 1, { rz: -a - 0.35, ry: 0.4 })); }
    }
    for (let i = 0; i < 9; i++) parts.push(put(box(1.2, H - 14, 1.2), 0x3a3b47, x0 + 10 + i * 10, H / 2, z0 - 3));
    for (let i = 0; i < 8; i++) parts.push(put(box(70, 1.4, 3), 0x101117, cx, H + 0.4, z0 + 62 + i * 13));
    parts.push(put(cyl(5, 5, 2, 14), METAL, x1 - 22, H + 1, z0 + 20)); lights.push(put(new THREE.TorusGeometry(5.6, 0.9, 5, 18), CYAN, x1 - 22, H + 1.4, z0 + 20, { rx: Math.PI / 2 }));
    for (let i = 0; i < 3; i++) parts.push(put(box(8, 1.2, 4), 0x101117, x0 + 20 + i * 13, H + 0.4, z0 + 20));
    // The open side: a board, the cooler, memory, the graphics card and the power supply's shroud, in a frame
    const at = inside(parts, x0, 0, cz), lit = inside(lights, x0, 0, cz);
    at(box(1, H - 16, D - 14), 0x2a2546, -0.6, H / 2, 0); at(box(2, 108, 96), 0x26413f, -1.4, 128, 22); at(box(5, 34, D - 14), PLASTIC, -2, 25, 0); at(box(1, 9, 40), CREAM, -5, 25, 40);
    at(cushion(9, 25, 122, 3), 0x565a6c, -5, 84, 8); for (const z of [-30, 8, 46]) at(cyl(10, 10, 2, 16), PLASTIC, -10, 84, z, { rz: Math.PI / 2 });
    at(cyl(17, 17, 8, 20), PLASTIC, -4, 142, 32, { rz: Math.PI / 2 }); lit(new THREE.TorusGeometry(14, 2, 6, 24), CYAN, -8.4, 142, 32, { ry: Math.PI / 2 });
    for (const dz of [-6, 8]) at(tube([[-6, 150 + dz * 0.3, 32 + dz], [-9, 172, 6 + dz], [-6, 186, -26 + dz]], 2.6, 14, 6), 0x15161c);
    for (let i = 0; i < 4; i++) at(box(4, 42, 3.4), 0x4b4d5a, -3.4, 142, 3 - i * 6), lit(box(4.4, 6, 3.4), [PINK, VIOLET, CYAN, VIOLET][i], -3.4, 165, 3 - i * 6);
    lit(box(1, 3, 110), PINK, -9.8, 98, 8); lit(box(1, 3, D - 20), VIOLET, -2, 44, 0);
    for (const [y, z, h, d] of [[4, 0, 8, D], [H - 4, 0, 8, D], [H / 2, -D / 2 + 4, H, 8], [H / 2, D / 2 - 4, H, 8]]) at(box(3, h, d), PLASTIC, -1.5, y, z);
    glow.push({ at: [x0 - 11, 110, cz], w: 210, h: 230, color: PINK, k: 0.4, ry: -Math.PI / 2 }, { at: [x0 - 60, 1.8, cz], w: 200, h: 240, color: PINK, k: 0.45, rx: -Math.PI / 2 }, { at: [cx, 1.8, z0 - 50], w: 230, h: 150, color: CYAN, k: 0.4, rx: -Math.PI / 2 });
}
/** Two ear cups on a padded band, hung over a stand. */
function drawHeadphones(s, { parts, lights }) {
    const at = inside(parts, s.cx, s.y0 + up, s.cz, { ry: 0.5 }), H = s.y1 - s.y0, y = H - 34;
    at(cyl(21, 23, 4, 24), PLASTIC, 0, 2); at(cyl(3, 3, H - 8, 10), METAL, 0, H / 2 - 2); at(cushion(26, 6, 15, 3), METAL, 0, H - 9);
    at(new THREE.TorusGeometry(28, 3.6, 8, 24, Math.PI), LEATHER, 0, y + 3, 0, { sy: 1.05 }); at(new THREE.TorusGeometry(25, 2.6, 8, 18, Math.PI * 0.6), RED, 0, y + 3, 0, { rz: Math.PI * 0.2 });
    for (const k of [-1, 1]) at(cyl(16, 16, 9, 22), LEATHER, k * 27, y - 6, 0, { rz: Math.PI / 2 }), at(cyl(14, 14, 8, 22), 0x17181e, k * 20, y - 6, 0, { rz: Math.PI / 2 }), inside(lights, s.cx, s.y0 + up, s.cz, { ry: 0.5 })(new THREE.TorusGeometry(10, 1.2, 6, 20), VIOLET, k * 32, y - 6, 0, { ry: Math.PI / 2 });
    at(tube([[-30, y - 16, 6], [-32, y - 26, 20], [-20, y - 27, 32]], 1.5, 10, 6), PLASTIC); at(ball(3.2, 8), 0x17181e, -19, y - 27, 33);
}
/** A lamp on two sprung arms, its shade over the notebooks. */
function drawDeskLamp(s, { parts, lights, glow }) {
    const x = s.cx, y = s.y0 + up, z = s.cz, a = [x, y + 6, z], b = [x + 2, y + 78, z + 10], c = [x + 10, y + 132, z - 46];
    parts.push(put(cyl(19, 21, 6, 24), RED, x, y + 3, z), put(cyl(5, 6, 8, 12), CHROME, x, y + 9, z));
    for (const [p, q] of [[a, b], [b, c]]) for (const o of [-3, 3]) parts.push(put(tube([[p[0] + o, p[1], p[2]], [(p[0] + q[0]) / 2 + o, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [q[0] + o, q[1], q[2]]], 1.5, 4, 6), CHROME, 0, 0, 0));
    for (const p of [b, c]) parts.push(put(cyl(4.5, 4.5, 12, 12), PLASTIC, ...p, { rz: Math.PI / 2 }));
    const at = inside(parts, c[0] + 1, c[1] - 6, c[2] - 6, { rx: 0.35 });
    at(new THREE.CylinderGeometry(7, 22, 26, 22, 1, true), RED, 0, -10, 0); at(new THREE.CylinderGeometry(21.4, 6.4, 25.4, 22, 1, true).scale(1, -1, 1), CREAM, 0, -10, 0); at(cyl(8, 8, 8, 14), RED, 0, 6, 0);
    inside(lights, c[0] + 1, c[1] - 6, c[2] - 6, { rx: 0.35 })(ball(8.5, 14), 0xffe2a0, 0, -14, 0);
    glow.push({ at: [c[0] + 4, y + 2.6, c[2] - 22], w: 190, h: 170, color: AMBER, k: 0.75, rx: -Math.PI / 2 });
}
export function drawDesk(arena, out) {
    const top = find(arena, 'desk.top'), { parts, lights, glow } = out;
    if (!top) return;
    const [x0, , z0] = top.min, [x1, y1, z1] = top.max, y = y1 + up, W = x1 - x0, D = z1 - z0;
    // Four boards with a rounded front edge, an iron frame under them, a cable tray, sockets
    for (let i = 0; i < 4; i++) parts.push(put(block(W, size(top, 1), D / 4), [OAK, 0xb08257, 0xa27349, 0xad7e53][i], mid(top, 0), y - 8, z0 + (i + 0.5) * D / 4));
    parts.push(put(cyl(8, 8, W - 2, 14), 0xb08257, mid(top, 0), y - 8, z0 + 3, { rz: Math.PI / 2 }));
    for (const z of [z0 + 16, z1 - 14]) parts.push(put(block(W - 36, 9, 9), 0x3a3b47, 0, y - 20.5, z));
    parts.push(put(block(190, 5, 30), 0x3a3b47, -40, y - 30, z1 - 26), put(cushion(96, 9, 16, 3), WHITE, -60, y - 23, z1 - 26));
    for (let i = 0; i < 4; i++) parts.push(put(box(10, 1, 10), i < 3 ? PLASTIC : AMBER, -94 + i * 22, y - 18, z1 - 26));
    parts.push(put(new THREE.TorusGeometry(9, 2.2, 7, 20), PLASTIC, -120, y + 0.4, z1 - 18, { rx: Math.PI / 2 }), put(cyl(8, 8, 0.8, 16), 0x101117, -120, y + 0.4, z1 - 18));
    for (const [x, sway] of [[-124, 26], [-118, -14], [-30, 12]]) parts.push(put(tube([[x, y - 24, z1 - 16], [x + sway, y - 120, z1 - 12], [x - sway * 0.6, y - 220, z1 - 14], [x + 60, 5, z1 - 26], [x + 150, 4, z1 - 14]], 1.8, 30, 6), 0x15161c, 0, 0, 0));
    for (const [id, s] of [['desk.leftPanel', -1], ['desk.rightPanel', 1]]) { const p = find(arena, id); if (p) for (const z of [z0 + 6, z1 - 6]) parts.push(put(block(size(p, 0) + 5, size(p, 1), 9), 0x3a3b47, mid(p, 0), (p.min[1] + p.max[1]) / 2 + up, z)), parts.push(put(cyl(3, 3, 2, 10), METAL, p[s < 0 ? 'min' : 'max'][0] + s * 1, y - 34, z0 + 30, { rz: Math.PI / 2 })); }
    lights.push(put(box(W - 40, 2.4, 2.4), VIOLET, 0, y - 17.4, z0 + 9));
    glow.push({ at: [0, 130, 822], w: 640, h: 420, color: VIOLET, k: 0.5, ry: Math.PI }, { at: [0, 1.6, 700], w: 620, h: 420, color: VIOLET, k: 0.35, rx: -Math.PI / 2 });
    drawMonitor(arena, out, y);
    const keys = find(arena, 'keyboard'), mouse = find(arena, 'mouse'), pc = find(arena, 'pc'), lamp = find(arena, 'desk.lamp'), phones = find(arena, 'headphones');
    // A desk mat with a stitched edge under the keyboard and the mouse
    if (keys && mouse) {
        const l = Math.min(keys.min[0], mouse.min[0]) - 18, r = Math.max(keys.max[0], mouse.max[0]) + 18, f = Math.min(keys.min[2], mouse.min[2]) - 22, b = keys.max[2] + 12;
        parts.push(put(cushion(r - l, 2, b - f, 0.9), VIOLET, (l + r) / 2, y + 0.7, (f + b) / 2), put(cushion(r - l - 4, 2.4, b - f - 4, 1), 0x2b2745, (l + r) / 2, y + 0.9, (f + b) / 2));
        drawKeyboard(keys, out); drawMouse(mouse, out);
    }
    if (pc) drawPc(pc, out);
    if (lamp) drawDeskLamp(lamp, out);
    if (phones) drawHeadphones(phones, out);
    // Mug with coffee, notebooks and a pencil, a can, a phone, biscuits on a plate
    const mug = inside(parts, -205, y, 626, { ry: 2.5 });
    mug(new THREE.CylinderGeometry(15, 14, 37, 24, 1, true), WHITE, 0, 18.5); mug(new THREE.CylinderGeometry(13.2, 12.6, 36, 24, 1, true).scale(-1, 1, 1), CREAM, 0, 19); mug(cyl(14, 13.4, 2, 24), WHITE, 0, 1); mug(cyl(13, 13, 1, 22), 0x4b2d1c, 0, 31); mug(new THREE.TorusGeometry(14.1, 1, 6, 26), WHITE, 0, 37, 0, { rx: Math.PI / 2 }); mug(new THREE.TorusGeometry(10, 2.5, 8, 18, Math.PI * 1.15), WHITE, 14, 19, 0, { rz: -Math.PI * 0.575 }); mug(cyl(15.1, 14.8, 9, 24), PINK, 0, 20);
    [[RED, 0.16], [0x2f6fd8, -0.1], [0xf0b92e, 0.3]].forEach(([c, ry], i) => { const at = inside(parts, -199 + i, y + i * 7, 694, { ry }); at(box(56, 5, 80), CREAM, 1, 3.4, 0); at(box(59, 1.2, 83), c, 0, 0.7, 0); at(box(59, 1.2, 83), c, 0, 6.3, 0); at(box(1.4, 6.6, 83), c, -29.4, 3.5, 0); });
    const pencil = inside(parts, -192, y + 23.4, 690, { ry: -0.7 }); pencil(cyl(1.7, 1.7, 60, 6), 0xf4c23a, 0, 0, 0, { rx: Math.PI / 2 }); pencil(cyl(0.2, 1.7, 6, 6), CREAM, 0, 0, 33, { rx: Math.PI / 2 }); pencil(cyl(1.8, 1.8, 5, 8), PINK, 0, 0, -32, { rx: Math.PI / 2 });
    drawCan(parts, 206, y, 640, 0x9dff5a);
    const phone = inside(parts, 160, y, 622, { ry: 0.5 }); phone(cushion(30, 3.4, 62, 1.6), PLASTIC, 0, 1.7); inside(lights, 160, y, 622, { ry: 0.5 })(box(26, 0.5, 55), 0x4a6cff, 0, 3.6); inside(lights, 160, y, 622, { ry: 0.5 })(box(20, 0.6, 8), 0xffffff, 0, 3.7, 14);
    const plate = inside(parts, 84, y, 628); plate(cyl(28, 18, 4, 28), WHITE, 0, 2); plate(new THREE.TorusGeometry(26.5, 1.4, 6, 30), WHITE, 0, 4, 0, { rx: Math.PI / 2 });
    for (const [x, z, h] of [[-9, 4, 5], [9, -5, 5], [3, 9, 6], [0, 1, 10]]) { plate(cyl(9, 9.4, 4, 16), 0xc98a4a, x, h + 1, z, { rx: h > 9 ? 0.3 : 0 }); for (let i = 0; i < 4; i++) plate(ball(1.5, 6), 0x3b2418, x + Math.cos(i * 1.9) * 5, h + 3.2, z + Math.sin(i * 1.9) * 5); }
    for (let i = 0; i < 9; i++) parts.push(put(ball(1.1 + (i % 3) * 0.4, 5), 0xc98a4a, 58 + (i * 37 % 50), y + 0.8, 604 + (i * 23 % 40)));
}
/** A tall drink can, 66 high. */
export function drawCan(parts, x, y, z, color, t = {}) {
    const at = inside(parts, x, y, z, t);
    at(cyl(13, 13, 54, 22), color, 0, 32); at(cyl(10.6, 13, 6, 22), CHROME, 0, 62); at(cyl(13, 10.4, 5, 22), CHROME, 0, 2.6); at(cyl(10.2, 10.2, 0.8, 20), METAL, 0, 64.6); at(box(5, 0.8, 8), CHROME, 0, 65.6, 2);
    at(new THREE.CylinderGeometry(13.2, 13.2, 20, 22, 1, true, -1, 2), PLASTIC, 0, 34); at(profile([[-3, 9], [4, 9], [0.5, 2], [5, 2], [-3, -9], [-0.5, -1], [-5, -1]], 0.8), WHITE, 0, 34, 13.4);
}

// --- The bed ------------------------------------------------------------------------------------------------------------
const rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const ridge = t => 1 - Math.abs(2 * t - 1);
export function drawBed(arena, { parts, cloth: cloths, lights, glow }) {
    const m = find(arena, 'bed.mattress'), frame = find(arena, 'bed.frame'), head = find(arena, 'bed.headboard');
    if (!m || !frame) return;
    const [x0, , z0] = m.min, [x1, , z1] = m.max, top = m.max[1] + up, low = m.min[1] + up, W = x1 - x0, D = z1 - z0, fy = frame.min[1] + up, fh = size(frame, 1), cx = mid(m, 0), cz = mid(m, 2);
    const K = arena.flags?.length ? 0.45 : 1; // where a flag stands on the bedding, the bedding lies lower
    // Frame: rails, slats, a middle beam, turned feet
    parts.push(put(block(W - 6, 9, D - 6), 0x5e3d2a, cx, fy + fh - 5, cz), put(block(W, fh, 14), WALNUT, cx, fy + fh / 2, z1 - 7), put(block(14, fh, D), WALNUT, x1 - 7, fy + fh / 2, cz), put(block(14, fh, D), WALNUT, x0 + 7, fy + fh / 2, cz), put(block(W, 5, 17), 0x8d6143, cx, fy + fh + 1, z1 - 7), put(block(17, 5, D), 0x8d6143, x1 - 7, fy + fh + 1, cz));
    for (let i = 0; i < 13; i++) parts.push(put(block(26, 5, D - 24), 0xb98d62, x0 + 34 + i * (W - 68) / 12, fy + fh - 12, cz));
    parts.push(put(block(W - 26, 11, 16), 0x5e3d2a, cx, fy + 9, cz));
    for (const s of arena.solids) if (s.id.startsWith('bed.leg')) parts.push(put(block(size(s, 0), size(s, 1) * 0.42, size(s, 2)), WALNUT, mid(s, 0), s.max[1] + up - size(s, 1) * 0.21, mid(s, 2)), put(cyl(14, 9, size(s, 1) * 0.56, 16), 0x8d6143, mid(s, 0), size(s, 1) * 0.3, mid(s, 2)), put(cyl(10, 10, 3, 14), PLASTIC, mid(s, 0), 1.5, mid(s, 2)));
    lights.push(put(box(W - 40, 2.4, 2.4), PINK, cx, fy - 1, z1 - 16), put(box(2.4, 2.4, D - 40), PINK, x1 - 16, fy - 1, cz));
    glow.push({ at: [cx, 1.6, z1 + 12], w: 860, h: 300, color: PINK, k: 0.4, rx: -Math.PI / 2 }, { at: [x1 + 14, 1.6, cz], w: 260, h: 640, color: PINK, k: 0.34, rx: -Math.PI / 2 });
    // Along the wall padded panels with buttons
    if (head) {
        const n = 6, w = W / n, y0 = top + 4, h = (head.max[1] + up - y0) / 2;
        parts.push(put(block(W, head.max[1] + up, 12), 0x3f4b66, cx, (head.max[1] + up) / 2, z0 + 7));
        for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) {
            parts.push(put(cushion(w - 2.5, h - 2.5, 20, 9), (i + j) % 2 ? 0x5d6f92 : 0x566788, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, z0 + 17));
            parts.push(put(ball(3.4, 6), 0x46546f, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, z0 + 27, { sz: 0.5 }));
        }
    }
    // Mattress with its welts, the sheet over it creased where someone lay
    parts.push(put(cushion(W - 4, top - low, D - 4, 13), 0xdfe2ee, cx, (top + low) / 2, cz));
    for (const y of [low + 8, top - 9]) parts.push(put(tube([[x0 + 8, y, z1 - 0.5], [cx, y, z1 - 0.5], [x1 - 8, y, z1 - 0.5]], 2, 6, 6), 0xb4b9d0, 0, 0, 0), put(tube([[x1 - 0.5, y, z0 + 8], [x1 - 0.5, y, cz], [x1 - 0.5, y, z1 - 8]], 2, 6, 6), 0xb4b9d0, 0, 0, 0));
    const crease = (x, z) => ridge(noise(x * 0.02 + noise(z * 0.013, 4) * 2.4, z * 0.007 + 7)) ** 4 * 7 + ridge(noise(x * 0.011 - z * 0.017, z * 0.012 + 3)) ** 6 * 6;
    cloths.push(cloth(26, 28, (u, v) => { const x = mix(x0 + 8, x0 + 370, u), z = mix(z0 + 30, z1 - 9, v); return [x, top + 0.6 + crease(x, z) * Math.min(1, 8 * Math.min(u, 1 - u, v, 1 - v)), z]; }, (u, v) => rgb(0xe6e8f4, 0.8 + 0.028 * crease(mix(x0 + 8, x0 + 370, u), mix(z0 + 30, z1 - 9, v)))));

    // Two pillows at the west end: one flat, one pushed up against the corner
    const pillow = (x, y, z, w, d, h, color, turn) => {
        const e = new THREE.Euler(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0, 'YXZ'), q = new THREE.Vector3();
        for (const side of [1, -1]) cloths.push(cloth(12, 14, (u, v) => { // full in the middle, drawn in along its seams, its corners sharp
            const a = u * 2 - 1, b = v * 2 - 1, full = ((1 - a * a) * (1 - b * b)) ** 0.42, dent = 9 * noise(u * 3.1 + w, v * 3.3) + 3 * ridge(noise(u * 7, v * 5 + w));
            q.set(a * w / 2 * (1 - 0.09 * (1 - b * b)), side * full * (h / 2 - dent * 0.5), b * d / 2 * (1 - 0.07 * (1 - a * a))).applyEuler(e);
            return [x + q.x, y + q.y, z + q.z];
        }, (u, v) => rgb(color, 0.74 + 0.26 * Math.min(1, 6 * Math.min(u, 1 - u, v, 1 - v)))));
    };
    pillow(x0 + 92, top + 21, z1 - 165, 160, 226, 56, 0xf2ecff, { ry: 0.14, rz: 0.05 });
    pillow(x0 + 66, top + 50, z0 + 146, 152, 216, 58, 0xc3b2f4, { ry: -0.2, rz: -0.62 });

    // The duvet, thrown back: it lies in heaps, its near side hangs over the edge, its west border is rolled over
    const back = z0 + 34, edge = z1 + 3, flat = edge - back;
    const heap = (x, s) => { // its height over the mattress at x, s units from the wall
        const warp = noise(x * 0.009 + 3, s * 0.009) * 3, a = ridge(noise(x * 0.0085 + warp, s * 0.0065 + 11)) ** 3, b = ridge(noise(x * 0.021 - s * 0.012, s * 0.017 + warp)) ** 2, c = noise(x * 0.006 + 20, s * 0.0055 + 2);
        return K * (8 + 27 * a + 5 * b + 24 * c * c + 26 * Math.exp(-(((x - 175) / 75) ** 2) - ((s - 150) / 90) ** 2));
    };
    const border = s => x0 + 236 + 74 * noise(s * 0.011, 8) - s * 0.12 + 14 * Math.sin(s * 0.03);
    const hem = u => flat + 40 + 58 * noise(u * 4.2 + 1.5, 5) + 12 * Math.sin(u * 23);
    const fold = (u, v) => {
        const s = v * hem(u), left = border(s), x = mix(left, x1 + 2 - 10 * noise(s * 0.02, 1), u) + 7 * (noise(u * 9, s * 0.014) - 0.5), rim = Math.min(1, u * 14 + 0.16, (1 - u) * 16 + 0.1, v * 12 + 0.1);
        const roll = K * 24 * Math.exp(-(((u - 0.055) / 0.045) ** 2)), h = heap(x, Math.min(s, flat)) * rim + roll;
        if (s <= flat - 12) return { x, y: top + 1 + h, z: back + s, h, s };
        const over = s - flat + 12, turn = Math.min(1, over / 24), waves = 7 * Math.sin(x * 0.055 + 2 * noise(x * 0.02, 3)) * turn; // round the edge and down
        return { x, y: top + 1 + h * (1 - turn) - Math.max(0, over - 12) - turn * 6, z: back + flat - 12 + Math.sin(turn * Math.PI / 2) * 14 + turn * (6 + waves + h * 0.12), h: h * (1 - turn * 0.5) + waves, s };
    };
    const NAVY = 0x4456a8, LINING = 0xaebcff;
    cloths.push(cloth(50, 46, (u, v) => { const f = fold(u, v); return [f.x, f.y, f.z]; }, (u, v) => {
        const f = fold(u, v), k = 0.55 + 0.6 * Math.min(1, Math.max(0, f.h) / (44 * K)), row = Math.round(v * 60) % 12;
        return rgb(u < 0.075 ? LINING : row === 1 ? PINK : row === 3 ? 0x5fd6ee : NAVY, k);
    }));
    // A knitted throw across the foot of the bed
    cloths.push(cloth(16, 42, (u, v) => {
        const s = 150 + v * (flat - 60 + 24 * noise(u * 5, 2)), x = x1 - 118 + u * 108 - s * 0.09 + 6 * Math.sin(s * 0.021), y = top + 10 + heap(x, Math.min(s, flat)) + 3 * ridge(noise(u * 6, s * 0.03));
        if (s <= flat - 12) return [x, y, back + s];
        const over = s - flat + 12, turn = Math.min(1, over / 24);
        return [x, mix(y, top - 2, turn) - Math.max(0, over - 12), back + flat - 12 + Math.sin(turn * Math.PI / 2) * 16 + turn * (27 + 4 * Math.sin(u * 11))];
    }, (u, v) => rgb(Math.floor(v * 22) % 4 === 0 ? CREAM : Math.floor(v * 22) % 4 === 2 ? 0xe0803a : AMBER, 0.72 + 0.28 * Math.abs(Math.sin(u * 31.4) * Math.sin(v * 81.7)))));

    // Left lying about: a controller, an open comic, a T-shirt, socks on the floor
    const pad = inside(parts, x0 + 196, top + 9, z1 - 74, { ry: 2.5, rx: -0.08 }), glowPad = inside(lights, x0 + 196, top + 9, z1 - 74, { ry: 2.5, rx: -0.08 });
    pad(cushion(50, 11, 28, 5), WHITE, 0, 0, 0); for (const s of [-1, 1]) { pad(cushion(15, 12, 34, 6), WHITE, s * 23, -1, 9, { ry: s * 0.3 }); pad(cyl(4.4, 3.4, 5, 14), PLASTIC, s * 10, 7, 7); pad(cushion(14, 4, 6, 2), PLASTIC, s * 18, 1, -14); }
    pad(box(11, 2.4, 3.6), PLASTIC, -18, 6, -3); pad(box(3.6, 2.4, 11), PLASTIC, -18, 6, -3); [[0, -5, LIME], [5, 0, RED], [0, 5, CYAN], [-5, 0, PINK]].forEach(([x, z, c]) => pad(cyl(2.1, 2.1, 2.6, 10), c, 18 + x, 6, -3 + z)); glowPad(cyl(3, 3, 1, 14), CYAN, 0, 6, -5);
    const comic = inside(parts, x0 + 228, top + 6, z0 + 190, { ry: 0.5 });
    for (const s of [-1, 1]) { comic(box(50, 2.6, 76), WHITE, s * 25, 2.4, 0, { rz: s * 0.09 }); for (const [x, z, w, d, c] of [[12, -22, 20, 26, CYAN], [36, -22, 22, 26, 0xffe25a], [25, 14, 44, 34, s < 0 ? RED : VIOLET]]) comic(box(w, 0.6, d), c, s * x, 4 + x * 0.09, z, { rz: s * 0.09 }); }
    comic(cushion(24, 1, 13, 0.5), WHITE, 32, 7.8, 12, { rz: 0.09 });
    cloths.push(cloth(18, 18, (u, v) => { // crumpled on the floor by the bed
        const a = u * 2 - 1, b = v * 2 - 1, r = 1 - 0.28 * noise(u * 5 + 2, v * 5), h = 26 * (1 - Math.min(1, Math.hypot(a, b) / 1.25)) * ridge(noise(u * 4.4 + 3, v * 3.7)) + 3 * noise(u * 11, v * 11);
        return [x1 + 62 + a * 44 * r + b * 10, 1 + h, z1 - 190 + b * 52 * r];
    }, (u, v) => rgb(v > 0.42 && v < 0.62 && u > 0.2 && u < 0.8 ? WHITE : 0x2fb8a6, 0.55 + 0.6 * ridge(noise(u * 4.4 + 3, v * 3.7)))));
    for (const [x, z, ry] of [[x1 + 34, z1 + 6, 0.4], [x1 + 66, z1 - 24, -0.9]]) { const at = inside(parts, x, 5, z, { ry }); at(cushion(13, 8, 38, 4), WHITE, 0, 0, 0); at(cushion(13, 8, 26, 4), WHITE, 9, 0, 16, { ry: 1.2 }); at(cushion(14, 9, 6, 3), PINK, 0, 0, -16); at(cushion(14, 9, 4, 2), CYAN, 0, 0, -8); }
}

// --- Overhead -----------------------------------------------------------------------------------------------------------
/** The fan's rod and motor, and what hangs under it: the chandelier, or a lamp of its own (the solid 'fan.lamp'). */
export function drawLamp(arena, { parts, lights, glow }) {
    const { fan } = arena;
    if (fan) {
        const [x, y0, z] = fan.c, y = y0 + up, top = arena.room.max[1] + up, t = fan.thick / 2;
        parts.push(put(cyl(24, 13, 20, 24), PLASTIC, x, top - 10, z), put(cyl(5, 5, top - y - 20, 14), CHROME, x, (top + y) / 2, z));
        parts.push(put(cyl(16, 27, 9, 28), PLASTIC, x, y + t + 14, z), put(cyl(27, 27, 10, 28), 0x3a3b47, x, y + t + 5, z), put(new THREE.TorusGeometry(27, 1.6, 7, 32), CHROME, x, y + t + 1, z, { rx: Math.PI / 2 }));
    }
    const lamp = find(arena, 'fan.lamp');
    if (lamp) { // a frosted bowl in a ring, two pull chains
        const [x, y0, z] = lamp.c, y = y0 + up, r = lamp.r;
        parts.push(put(cyl(r + 2, r * 0.7, 9, 28), 0x3a3b47, x, y + r * 0.55, z), put(new THREE.TorusGeometry(r + 1, 2, 8, 32), CHROME, x, y + r * 0.42, z, { rx: Math.PI / 2 }));
        lights.push(put(new THREE.SphereGeometry(r, 26, 12, 0, TAU, Math.PI / 2, Math.PI / 2), 0xffe3b0, x, y + r * 0.4, z, { sy: 0.92 }));
        for (const s of [-1, 1]) { parts.push(put(cyl(0.7, 0.7, 40 + s * 8, 5), CHROME, x + s * (r + 1), y - 12 - s * 4, z)); parts.push(put(ball(3, 10), s > 0 ? CHROME : RED, x + s * (r + 1), y - 33 - s * 8, z)); }
        glow.push({ at: [x, y - r * 0.2, z + 0.1], w: 190, h: 190, color: AMBER, k: 0.35 }, { at: [x, y - r * 0.2, z], w: 190, h: 190, color: AMBER, k: 0.35, ry: Math.PI / 2 });
    }
    const stem = find(arena, 'chandelier.stem');
    if (stem) {
        const BRASS = 0xc9a55a, y0 = stem.y0 + up, y1 = stem.y1 + up;
        parts.push(put(cyl(4, 4, y1 - y0, 12), BRASS, 0, (y0 + y1) / 2, 0), put(ball(11, 18), BRASS, 0, y0 + 9, 0, { sy: 0.8 }), put(ball(5, 12), BRASS, 0, y0 - 2, 0), put(cyl(9, 5, 7, 16), BRASS, 0, y1 - 8, 0));
        for (const s of arena.solids) if (s.id.startsWith('chandelier.arm')) { // a drawn rod in place of a beam
            const at = inside(parts, s.c[0], s.c[1] + up, s.c[2], { ry: s.yaw });
            at(tube([[0, -2, -54], [0, -5, -20], [0, 3, 18], [0, 5, 46], [0, -3, 60], [0, -12, 60]], 3.2, 10, 6), BRASS);
        } else if (s.id.startsWith('chandelier.trinket')) { // a bulb in a small shade
            const [x, y, z] = [s.c[0], s.c[1] + up, s.c[2]];
            parts.push(put(cyl(1, 1, 16, 6), PLASTIC, x, y + 29, z), put(new THREE.CylinderGeometry(6, 16, 14, 20, 1, true), 0x3a3b47, x, y + 13, z), put(new THREE.CylinderGeometry(5.6, 15.6, 13.6, 20, 1, true).scale(-1, 1, 1), 0xffd58a, x, y + 13, z), put(cyl(5, 6, 6, 14), BRASS, x, y + 21, z));
            lights.push(put(ball(8.5, 10), 0xffd58a, x, y + 1, z, { sy: 1.15 }));
        }
    }
    if (stem || lamp) glow.push({ at: [0, 823, 0], w: 620, h: 620, color: AMBER, k: 0.5, rx: Math.PI / 2 }, { at: [0, 1.5, 0], w: 620, h: 700, color: AMBER, k: 0.22, rx: -Math.PI / 2 });
}
/** Blades of pale wood on iron brackets, rounded at the end and pitched to the air, a warning stripe near the tip. */
export function bladesMesh(fan) {
    const parts = [], w = Math.max(24, fan.width), l = fan.tip - fan.hub, a = w / 2;
    for (let k = 0; k < fan.blades; k++) {
        const at = inside(parts, 0, up, 0, { ry: k * TAU / fan.blades }), round = Array.from({ length: 7 }, (_, i) => { const t = -Math.PI / 2 + i / 6 * Math.PI; return [fan.tip - a * 0.55 + Math.cos(t) * a * 0.55, Math.sin(t) * a]; });
        // Outline in (length, width), extruded by its thickness, then laid flat along +z and pitched
        const slab = (points, thick, color, y) => { const g = profile(points, thick, 0.5); g.rotateX(Math.PI / 2); g.rotateY(-Math.PI / 2); g.rotateZ(0.2); at(g, color, 0, y, 0); };
        slab([[fan.hub + l * 0.17, -a * 0.72], ...round, [fan.hub + l * 0.17, a * 0.72]], 2.2, 0xc99a68, 0);
        slab([[fan.tip - 26, -a * 0.98], [fan.tip - 18, -a * 0.98], [fan.tip - 18, a * 0.98], [fan.tip - 26, a * 0.98]], 3, 0xff5a5a, 0);
        slab([[fan.hub - 4, -5], [fan.hub + l * 0.14, -6], [fan.hub + l * 0.3, -a * 0.5], [fan.hub + l * 0.3, a * 0.5], [fan.hub + l * 0.14, 6], [fan.hub - 4, 5]], 1.6, 0x3a3b47, -1.8);
    }
    parts.push(...[[24, 21, 6, 0x3a3b47, 0], [15, 11, 5, 0x9aa1ae, -4]].map(([r0, r1, h, c, y]) => put(cyl(r0, r1, h, 26), c, 0, y + up, 0)));
    return bake(parts);
}
