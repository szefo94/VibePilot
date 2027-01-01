/**
 * The town on the rug: houses put together from wooden blocks, their windows, doors and signs pasted on, trees on stands, street lamps, road signs, and
 * the cars parked behind the houses.
 *
 *   town(L)   all of it, into the lists of lookKit.js. Each house fills the solid of its name in rugMap.js
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { block } from '../../world/roomKit.js';
import { piece } from './lookKit.js';
import { ball, both, cone, cushion, cyl, fine, hoop, lathe, n, rich } from './planetariumShapes.js';
import { HOUSES } from './rugMap.js';

const PINE = 0xd8b27c, BEECH = 0xe4c898, CREAM = 0xeadfc2, OAK = 0xb08250, DARK = 0x3c4046, RED = 0xc8604a, YELLOW = 0xe0b04c, BLUE = 0x5b8fae, GREEN = 0x7fa665, ORANGE = 0xd88f4e, TEAL = 0x5a9a96, PLUM = 0x8a6492;
/** A building block: thin bevels, so that the courses lie close. */
const brick = (w, h, d) => profile([[-w / 2 + 1, -h / 2 + 1], [w / 2 - 1, -h / 2 + 1], [w / 2 - 1, h / 2 - 1], [-w / 2 + 1, h / 2 - 1]], d - 2, 1);
/** Of each house: the colours of its walls and its roof, the kind of roof, what stands in the street front (`f`: −1 south, 1 north). */
const LOOKS = {
    bakery: { a: YELLOW, b: RED, roof: 'gable', shop: ['bread', 52], f: -1 }, post: { a: BLUE, b: YELLOW, roof: 'flat', door: 'doorB', f: 1 }, school: { a: GREEN, b: RED, roof: 'hall', door: 'doorA', f: -1, clock: true }, cinema: { a: PLUM, b: YELLOW, roof: 'round', door: 'doorC', f: -1, poster: true },
    kiosk: { a: BLUE, b: TEAL, roof: 'gable', shop: ['goods', 46], f: -1 }, flat: { a: ORANGE, b: BLUE, roof: 'flat', door: 'doorA', f: 1 }, fire: { a: RED, b: CREAM, roof: 'flat', shop: ['gates', 76], f: -1 }, shop: { a: GREEN, b: GREEN, roof: 'hall', shop: ['goods', 52], f: -1 },
    stairs: { a: TEAL, b: RED, roof: 'gable', door: 'doorB', f: 1 }, station: { a: ORANGE, b: BLUE, roof: 'hall', door: 'doorC', f: -1, clock: true }, ticket: { a: YELLOW, b: RED, roof: 'gable', door: 'doorA', f: -1 }, hotel: { a: PLUM, b: RED, roof: 'hall', door: 'doorC', f: -1 },
    garage: { a: BLUE, b: ORANGE, roof: 'round', shop: ['shutter', 60], f: -1 }, mill: { a: CREAM, b: RED, roof: 'gable', door: 'doorA', f: 1, sails: true },
};
const WINDOWS = ['winA', 'winB', 'winA', 'winD', 'winC', 'winA'];

function house(L, o, k) {
    const id = o.id.slice(6), q = LOOKS[id], w = o.max[0] - o.min[0], h = o.max[1] - o.min[1], d = o.max[2] - o.min[2], t = piece(L, (o.min[0] + o.max[0]) / 2, 0, (o.min[2] + o.max[2]) / 2), roofH = Math.min(30, h * 0.32), body = h - roofH, rows = Math.max(2, Math.round(body / 23)), up = body / rows;
    for (let j = 0; j < rows; j++) { // courses of blocks with staggered joints, some painted, some left bare
        const cut = w > 120 ? [0.25, 0.5, 0.25] : j % 2 ? [0.5, 0.5] : [0.36, 0.64]; let x = -w / 2; cut.forEach((c, i) => { const a = w * c; const c3 = (i + j) % 3; t[c3 === 2 ? 'w' : 'p'](brick(a - 0.3, up - 0.3, d - (i % 2) * 0.5), c3 === 0 ? q.a : c3 === 1 ? CREAM : (j + k) % 2 ? PINE : BEECH, x + a / 2, up * (j + 0.5), 0); x += a; });
    }
    // Windows, each with its sill; the door or the shop front in the street; the sign over it
    const high = Math.min(18, up * 0.76), wide = high * 0.79, cols = w > 120 ? [-0.36, -0.12, 0.12, 0.36] : w > 86 ? [-0.3, 0, 0.3] : [-0.24, 0.24]; let i = k;
    both(s => { const f = q.f === s; for (let j = f ? 1 : 0; j < rows; j++) for (const c of cols) { if (!f && !j && c === cols[1]) continue; t.stick(WINDOWS[i++ % 6], wide, high, c * w, up * (j + 0.52), s * (d / 2 + 0.25), { ry: s > 0 ? 0 : Math.PI }); if (rich) t.w(block(wide + 3, 1.8, 3.4), i % 3 ? CREAM : q.b, c * w, up * (j + 0.52) - high / 2 - 0.6, s * (d / 2 + 0.9)); } if (!f) t.stick('doorB', 14, 20, cols[1] * w, 10, s * (d / 2 + 0.3), { ry: s > 0 ? 0 : Math.PI }); });
    both(s => { for (let j = 0; j < rows; j++) for (const c of d > 90 ? [-0.32, 0, 0.32] : [-0.23, 0.23]) { t.stick(WINDOWS[i++ % 6], wide, high, s * (w / 2 + 0.25), up * (j + 0.52), c * d, { ry: s * Math.PI / 2 }); if (fine) t.w(block(3.4, 1.8, wide + 3), CREAM, s * (w / 2 + 0.9), up * (j + 0.52) - high / 2 - 0.6, c * d); } });
    const z = q.f * (d / 2 + 0.4), ry = q.f > 0 ? 0 : Math.PI, put = (name, a, b, x, y, e = 0) => t.stick(name, a, b, x, y, z + q.f * e, { ry });
    if (q.shop) { const b = Math.min(up * 0.98, 26); put(q.shop[0], q.shop[1], b, q.shop[0] === 'gates' ? 0 : -w * 0.13, b / 2); if (q.shop[0] !== 'gates') put('doorC', 15, 21, w * 0.33, 10.5); } else { put(q.door, 18, Math.min(25, up), 0, Math.min(25, up) / 2); both(s => put('winA', wide, high, s * w * 0.3, up * 0.52)); }
    t.w(block(w * 0.62 + 4, 13, 2.6), OAK, 0, up + 5, z + q.f * 0.8); put(`sign.${id}`, w * 0.62 > 62 ? 62 : w * 0.62, 13 * Math.min(1, w * 0.62 / 50), 0, up + 5, 2.4); if (q.poster) both(s => put('poster', 13, 18, s * w * 0.36, 14, 0.2));
    if (q.door && rich) t.w(block(26, 2, 7), 0xb8ac94, 0, 1, z + q.f * 3);
    // The roof
    const r = Math.min(w, d) / 2;
    if (q.roof === 'gable' || q.roof === 'hall') {
        const along = q.roof === 'gable', span = along ? d : w, long = along ? w : d, a = Math.atan2(roofH, span / 2 + 3), slope = Math.hypot(roofH, span / 2 + 3); t.p(profile([[-span / 2 - 3, 0], [span / 2 + 3, 0], [0, roofH]], long + 4, 1), q.b, 0, body, 0, along ? { ry: Math.PI / 2 } : {});
        both(s => { const g = { rx: 0, ry: 0, rz: 0 }; if (along) { g.ry = s > 0 ? 0 : Math.PI; g.rx = -(Math.PI / 2 - a); } else { g.ry = s * Math.PI / 2; g.rx = -(Math.PI / 2 - a); } t.stick('tiles', long + 2, slope - 2, along ? 0 : s * (span / 4 + 1.9), body + roofH / 2 + 0.5, along ? s * (span / 4 + 1.9) : 0, g); });
        t.p(block(along ? long + 6 : 4, 3, along ? 4 : long + 6), q.b, 0, body + roofH, 0); both(s => t.stick('winR', roofH * 0.52, roofH * 0.52, along ? s * (long / 2 + 2.3) : 0, body + roofH * 0.38, along ? 0 : s * (long / 2 + 2.3), { ry: along ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI }));
        t.w(block(9, 20, 9), 0xb4694c, w * 0.26, body + roofH * 0.62, d * 0.16); t.w(block(12, 3, 12), CREAM, w * 0.26, body + roofH * 0.62 + 10, d * 0.16); if (rich) t.m(cyl(2, 2.4, 6, 8), 0x9a5a44, w * 0.26, body + roofH * 0.62 + 14, d * 0.16);
    } else if (q.roof === 'flat') { t.p(block(w + 3, 8, d + 3), q.b, 0, body + 4, 0); for (const u of [-1, -0.33, 0.33, 1]) both(v => t.w(block(13, roofH - 9, 13), u * v > 0 ? q.b : BEECH, u * (w / 2 - 7), body + 8 + (roofH - 9) / 2, v * (d / 2 - 7))); } else {
        t.p(block(w, 6, d), q.b, 0, body + 3, 0); const g = new THREE.CylinderGeometry(r * 0.9, r * 0.9, Math.max(w, d) * 0.94, n(26), 1, false, 0, Math.PI).scale(1, 1, (roofH - 6) / (r * 0.9)); t.p(g, q.a, 0, body + 6, 0, w > d ? { rz: Math.PI / 2, rx: -Math.PI / 2, order: 'XYZ' } : { rx: -Math.PI / 2 }); if (rich) { const y = body + roofH; t.w(ball(4, 12), YELLOW, 0, y + 2, 0); }
    }
    if (q.clock) put('clock', 15, 15, 0, body - 5, 1.2);
    if (q.sails) { for (let e = 0; e < 4; e++) { const a = e * Math.PI / 2 + 0.3; t.w(block(3, 34, 1.4), OAK, Math.sin(a) * 18, body - 8 + Math.cos(a) * 18, z + 4, { rz: -a }); t.w(block(9, 24, 1), CREAM, Math.sin(a) * 21 + Math.cos(a) * 5, body - 8 + Math.cos(a) * 21 - Math.sin(a) * 5, z + 4.6, { rz: -a }); } t.w(cyl(4, 4, 8, 12), RED, 0, body - 8, z + 3, { rx: Math.PI / 2 }); }
}
function street(L) {
    const tree = (x, z, k, i) => { const t = piece(L, x, 1, z); t.w(cyl(8 * k, 9 * k, 3, 16), PINE, 0, 1.5, 0); t.w(cyl(2.4, 2.8, 16 * k, 8), OAK, 0, 3 + 8 * k, 0);
        if (i % 3 === 2) { t.w(ball(14 * k, 18), 0x86ab62, 0, 31 * k, 0, { sy: 1.15 }); if (rich) for (let e = 0; e < 5; e++) t.p(ball(1.9, 8), RED, Math.sin(e * 2.4) * 12.4 * k, (27 + e * 3) * k, Math.cos(e * 2.4) * 12.4 * k); } else for (let e = 0; e < 3; e++) t.w(rich ? lathe([[0, 19 * k], [3 * k, 14 * k], [(15 - e * 3.4) * k, 1.6 * k], [(14.4 - e * 3.4) * k, 0], [0, 0]], 18) : cone((16 - e * 3.6) * k, 19 * k, 14), e % 2 ? 0x7cab68 : 0x649658, 0, (12.5 + e * 11) * k + (rich ? 0 : 9.5 * k), 0); };
    [[-566, 210, 1.2], [-586, 262, 1], [-570, 436, 1.3], [566, 430, 1.2], [590, 196, 1.1], [-86, 246, 1], [84, 172, 0.9], [-318, 288, 0.9], [90, 420, 1], [70, 408, 0.8], [312, 208, 0.9], [-314, 398, 0.8], [330, 512, 0.9], [-590, 610, 1.1]].forEach(([x, z, k], i) => tree(x, z, k, i));
    for (const [x, z] of [[-222, 148], [222, 148], [-98, 388], [98, 512], [-422, 512], [422, 272], [-98, 152], [222, 512]]) { const t = piece(L, x, 1, z); t.p(rich ? lathe([[5.4, 0], [5, 2], [2.4, 4], [1.6, 9], [0, 9]], 14) : cyl(4, 5, 4, 8), DARK, 0, 0, 0); t.p(cyl(1.1, 1.4, 50, 8), DARK, 0, 28, 0); if (rich) t.p(hoop(1.9, 0.7, 5, 10), 0xc9a052, 0, 46, 0, { rx: Math.PI / 2 }); t.l(ball(4.6, 14), 0xfff0c0, 0, 56, 0); t.p(cyl(1.2, 6, 4, 14), DARK, 0, 61, 0); t.p(ball(1.3, 8), 0xc9a052, 0, 63.4, 0); }
    for (const [x, z, name] of [[-98, 148, 'stop'], [98, 272, 'main'], [-422, 388, 'zebra'], [422, 512, 'give'], [-222, 512, 'main']]) { const t = piece(L, x + 9, 1, z + 9, { ry: x < 0 ? 0.5 : -0.5 }); t.p(cyl(4, 4.6, 2, 12), BEECH, 0, 1, 0); t.p(cyl(1, 1.2, 36, 8), CREAM, 0, 18, 0); both(s => t.stick(name, 17, 17, 0, 39, s * 1.4, { ry: s > 0 ? 0 : Math.PI })); }
    [[-60, 268, 1.57, YELLOW], [62, 150, 1.5, BLUE], [-322, 240, 0.1, ORANGE], [318, 246, 0.05, 0xc87a90], [40, 414, 1.6, RED], [-318, 500, 0, TEAL], [320, 440, 3.1, GREEN]].forEach(([x, z, ry, c], i) => {
        const t = piece(L, x, 1, z, { ry }); if (i % 3 === 1) { t.p(cushion(15, 13, 32, 3), c, 0, 10, 0); t.p(cushion(13.4, 5, 29, 2), 0xb4d2da, 0, 13.4, 0.8); t.p(block(15.2, 1.6, 31), CREAM, 0, 17, 0); } else { t.p(rich ? profile([[-15, 3], [15, 3], [15.4, 7], [13, 10], [6, 10.4], [-12, 10.4], [-15, 8]], 15, 1.4) : block(15, 7, 30), c, 0, rich ? 0 : 6.5, 0, rich ? { ry: -Math.PI / 2 } : {}); t.p(profile([[-10, 10], [6, 10], [2, 15.6], [-8, 15.6]], 12.6, 0.8), 0xb4d2da, 0, 0, 0, { ry: -Math.PI / 2 }); t.p(block(11.6, 1.4, 9.4), c, 0, 16, -3); }
        both(a => { both(b => { t.p(cyl(3.7, 3.7, 3, 14), DARK, a * 7, 3.7, b * 9, { rz: Math.PI / 2 }); if (rich) t.p(cyl(1.9, 1.9, 3.4, 9), CREAM, a * 7.1, 3.7, b * 9, { rz: Math.PI / 2 }); }); if (rich) { t.p(ball(1.4, 8), 0xfff2c8, a * 4.8, 7.4, 15.4); t.p(block(2.4, 1.4, 1), RED, a * 5, 8, -15.4); } }); if (rich) t.p(block(15, 1.6, 2), 0xd8d4c8, 0, 3.8, 15.6);
    });
}
export function town(L) { HOUSES.forEach((o, k) => house(L, o, k)); street(L); }
