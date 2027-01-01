/**
 * The white city: five walls one over the other, the gate, the bastions, the houses, the king's garden and his court.
 *
 *   buildCity(group, flat)     all of it, and what else is painted on stone (`flat`, lookKit.js stuck). Stone and houses come in SECTORS pieces of the circle, so that what lies behind the rider is not drawn
 *   fortress(group, L)   the stone lists as meshes, also used for the ruins on the plain (whitebellField.js): { stone, pave }
 * The solids are in whitebellMap.js; what stands out past them here is as far out as it always was. Every y is measured from the plain.
 * Nothing three.js is built when this module loads.
 */
import { foliage } from './lakeShore.js';
import { groundLevel } from '../../config.js';
import { part } from '../../core/meshkit.js';
import { stream } from '../../world/roomKit.js';
import { pictures, raw, stuck } from './lookKit.js';
import { CITY, FIELD, FIRES, GATE, KING, round } from './whitebellMap.js';
import { PICS, TOWN, ashlar, leaves, paving, town, turf } from './whitebellPaint.js';
import { TAU, beam, cone, cyl, fine, glowing, hoop, lathe, lay, limb, n, orb, pad, quilt, rich, sway, worked } from './whitebellKit.js';

const F = groundLevel, T = CITY.tiers, SECTORS = 6, WHITE = 0xd3cdc4, CREAM = 0xdcd4c6, GREY = 0xb4ada2, BURNT = 0x5a504a, GOLD = 0xc99c48, OAK = 0x7a5a3c;
const put = (geo, color, x, y, z, t) => part(geo, color, { x, y: F + y, z, ...t }), turned = a => Math.atan2(Math.sin(a), Math.cos(a));
/** A block that narrows upwards to k of its foot, without the face it stands on. */
export function taper(w, h, d, k = 1, kz = k) { const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position, I = Array.from(g.index.array); I.splice(18, 6); g.setIndex(I); for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * kz); } const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
/** A ring of masonry, or `of` its arcs: [radius, y] from below, outside first, every edge of it sharp. */
export const collar = (points, k, from = 0, arc = TAU) => points.slice(1).map((q, i) => new THREE.LatheGeometry([points[i], q].map(([r, y]) => new THREE.Vector2(r, y)), k, from, arc));

/** How dark it is at the foot of things: the walls and houses stand in each other's shade. */
function shade(x, y, z) { const d = Math.hypot(x - CITY.x, z - CITY.z); let low = 0; for (const { r, top } of T) if (d < r - 0.4 && y >= top - 0.2) low = top; return 0.6 + 0.4 * Math.min(1, (y - low) / 15); }
export function fortress(group, { stone = [], pave = [] }, dark = shade) {
    const wall = new THREE.MeshLambertMaterial({ map: ashlar(), vertexColors: true }), floor = new THREE.MeshLambertMaterial({ map: paving(), vertexColors: true });
    for (const [parts, mat, size, shadow] of [...(Array.isArray(stone[0]) ? stone : [stone]).map(q => [q, wall, 24, true]), [pave, floor, 17, false]]) if (parts.length) { const m = new THREE.Mesh(worked(parts, size, dark), mat); m.castShadow = shadow; m.receiveShadow = true; group.add(m); }
}

/** A house with its back to the hill, out of the painted sheet: w wide, d deep, h to the eaves. */
function house(Q, x, y, z, turn, w, d, h, i, tone, top) {
    const tall = h > 11, kind = tall ? 4 + i % 2 : i % 4, W = w / 2, D = d / 2, roof = ['roof0', 'roof1'][i % 3 === 1 ? 1 : 0], tile = tone === BURNT ? 0x4a4440 : [0xffffff, 0xe6ecf4, 0xd4dcea, 0xf0e8e0][i % 4], side = `side${i % 2}`, o = 0.8, up = Math.min(top - h, (i % 2 ? w : d) * 0.5);
    Q.at(x, y, z, turn).quad(`front${kind}`, [-W, 0, D], [W, 0, D], [W, h, D], [-W, h, D], tone).quad(side, [W, 0, D], [W, 0, -D], [W, h, -D], [W, h, D], tone).quad(side, [-W, 0, -D], [-W, 0, D], [-W, h, D], [-W, h, -D], tone).quad('plain', [W, 0, -D], [-W, 0, -D], [-W, h, -D], [W, h, -D], tone);
    if (i % 5 === 4) { const e = [0, h + up, 0], q = [[-W - o, h - 0.3, D + o], [W + o, h - 0.3, D + o], [W + o, h - 0.3, -D - o], [-W - o, h - 0.3, -D - o]]; for (let k = 0; k < 4; k++) Q.tri(roof, q[k], q[(k + 1) % 4], e, tile); } // a pyramid
    else if (i % 2) { const r = h + up, e = h - 0.5; Q.quad(roof, [W + o, e, D + o], [W + o, e, -D - o], [0, r, -D - o], [0, r, D + o], tile).quad(roof, [-W - o, e, -D - o], [-W - o, e, D + o], [0, r, D + o], [0, r, -D - o], tile).tri('gable', [-W, h, D], [W, h, D], [0, r - 0.3, D], tone).tri('gable', [W, h, -D], [-W, h, -D], [0, r - 0.3, -D], tone); if (rich()) for (const s of [-1, 1]) Q.quad('wood', ...(s > 0 ? [[0, r - 0.9, D + o], [W + o, e - 0.9, D + o], [W + o, e, D + o], [0, r, D + o]] : [[-W - o, e - 0.9, D + o], [0, r - 0.9, D + o], [0, r, D + o], [-W - o, e, D + o]])); }
    else { const r = h + up, e = h - 0.5; Q.quad(roof, [-W - o, e, D + o], [W + o, e, D + o], [W + o, r, 0], [-W - o, r, 0], tile).quad(roof, [W + o, e, -D - o], [-W - o, e, -D - o], [-W - o, r, 0], [W + o, r, 0], tile).tri('gable', [W, h, D], [W, h, -D], [W, r - 0.3, 0], tone).tri('gable', [-W, h, -D], [-W, h, D], [-W, r - 0.3, 0], tone);
        if (rich()) { Q.quad('wood', [-W - o, e - 0.7, D + o], [W + o, e - 0.7, D + o], [W + o, e, D + o], [-W - o, e, D + o]); if (i % 4 === 0 && w > 10) { const u = w * 0.2, y0 = h + up * 0.16, y1 = h + up * 0.74, f = D * 0.84 + o * 0.5, b = D * 0.1; Q.quad('dormer', [u - 1.6, y0, f], [u + 1.6, y0, f], [u + 1.6, y1, f], [u - 1.6, y1, f], tone).quad('plain', [u + 1.6, y0, f], [u + 1.6, y0, b], [u + 1.6, y1, b], [u + 1.6, y1, f], tone).quad('plain', [u - 1.6, y0, b], [u - 1.6, y0, f], [u - 1.6, y1, f], [u - 1.6, y1, b], tone).quad(roof, [u + 2.1, y1 - 0.3, f + 0.5], [u + 2.1, y1 - 0.3, b], [u, y1 + 1.5, b], [u, y1 + 1.5, f + 0.5], tile).quad(roof, [u - 2.1, y1 - 0.3, b], [u - 2.1, y1 - 0.3, f + 0.5], [u, y1 + 1.5, f + 0.5], [u, y1 + 1.5, b], tile).tri('plain', [u - 1.6, y1, f], [u + 1.6, y1, f], [u, y1 + 1.3, f], tone); } } }
    if (rich() && i % 3 !== 2) { const u = W * (i % 2 ? 0.55 : -0.6), v = -D * 0.35, l = Math.min(up + 1.4, top - h - 0.2); Q.crate('plain', u, h, v, 1.5, l, 1.5, tone).crate('iron', u, h + l - 0.5, v, 1.9, 0.5, 1.9); }
}

function walls(L, flat, Q, tops) {
    const r = stream(77), balls = [], flags = [];
    const S = a => L.stone[Math.floor(((turned(a) + TAU) % TAU) / TAU * SECTORS) % SECTORS], sector = a => Math.floor(((turned(a) + TAU) % TAU) / TAU * SECTORS) % SECTORS, arcs = TAU / SECTORS;
    T.forEach(({ r: R, top, roofs }, i) => {
        const under = i ? T[i - 1].top : 0, h = top - under, arc = [CITY.x, CITY.z, R], k = n(Math.round(R / 3), 12 + Math.round(R / 30)) , at = { arc };
        // The wall leans, on a foot of rough stone, and ends in a walk that stands out on corbels
        for (let s = 0; s < SECTORS; s++) { const seg = Math.max(3, Math.round(k / SECTORS)), ring = (pts, color) => { for (const g of collar(pts, seg, s * arcs, arcs)) L.stone[s].push(put(g, color, CITY.x, 0, CITY.z, at)); }; ring([[R + 3, under], [R + 1.4, under + h * 0.5], [R, top - 5]], WHITE); ring([[R + 4.6, under], [R + 4.2, under + 4], [R + 2.6, under + 5.2]], GREY); ring([[R, top - 5], [R + 2, top - 3], [R + 2, top + 1.3], [R - 1.4, top + 1.3], [R - 1.4, top]], CREAM); if (i < 4) ring([[R + 1.5, under + h * 0.5 - 0.7], [R + 2.3, under + h * 0.5], [R + 2.3, under + h * 0.5 + 1.2], [R + 1.2, under + h * 0.5 + 1.8]], CREAM); }
        L.pave.push(put(new THREE.RingGeometry(T[i + 1] ? T[i + 1].r - 1 : 0.1, R, k).rotateX(-Math.PI / 2), i === 4 ? 0xa89c88 : 0x8f8678, CITY.x, top, CITY.z));
        const m = Math.round(TAU * R / 7.4); for (let j = 0; j < m; j++) { const a = j / m * TAU, [x, z] = round(a, R + 0.4), q = S(a), c = [CREAM, WHITE, 0xc6beb2][j % 3]; q.push(put(taper(4.4, 3, 2.2, 0.98), c, x, top + 2.6, z, { ry: a })); if (rich()) q.push(put(taper(4.9, 0.9, 2.7, 0.6, 0.3), GREY, x, top + 4.5, z, { ry: a })); if (fine() && i < 3 && Math.abs(turned(a)) > 0.1) { const [u, v] = round(a + 0.5 * TAU / m, R + 1); q.push(put(taper(1.5, 3.2, 2.2, 1.1, 1.6), GREY, u, top - 4.4, v, { ry: a })); } }
        // Piers, and between them what is painted on the wall
        const piers = Math.round(TAU * R / 44), lean = { rx: -3 / h }; for (let j = 0; j < piers; j++) {
            const a = (j + 0.5) / piers * TAU, b = (j + 1) / piers * TAU, near = w => !i && Math.abs(turned(w)) < 0.14; if (!near(a)) { const [x, z] = round(a, R + 2.6), q = S(a), t = { ry: a }; q.push(put(taper(5.4, h * 0.5, 6.4, 0.9, 0.84), CREAM, x, under + h * 0.25, z, t), put(taper(4.2, h * 0.34, 4, 0.9, 0.7), WHITE, ...[round(a, R + 2)].flatMap(([u, v]) => [u, under + h * 0.67, v]), t)); if (rich()) q.push(put(taper(5.6, 2.2, 5.8, 0.72, 0.5), GREY, ...[round(a, R + 2.3)].flatMap(([u, v]) => [u, under + h * 0.5 + 1, v]), t)); }
            const behind = FIELD.slings.some(o => Math.abs(turned(b - o.a)) * R < 32 && Math.abs(o.r - R) < 20), banner = FIELD.banners.some(o => o.tier === i && Math.abs(turned(b - o.a)) * R < 12); if (near(b) || behind || Math.abs(turned(b)) * R < (i ? 0 : 52)) continue;
            const on = (da, dy, name, w, tall, out = 0.5, rz = 0) => { const q = b + da / R, [x, z] = round(q, R + 3 * (1 - dy / h) + out); stuck(flat, x, under + dy, z, { ry: q, ...lean })(name, w, tall, 0, 0, 0, { rz }); };
            if (!banner) on(0, h * 0.5 - 1, (i + j) % 4 === 2 ? 'niche' : j % 2 ? 'lancetA' : 'lancetB', (i + j) % 4 === 2 ? 17 : 25, 31, 2); if (!banner && rich()) { for (const s of [-15.5, 15.5]) on(s, h * 0.72, (j + i + (s > 0 ? 1 : 0)) % 3 ? 'slit' : 'slitLit', 2.8, 7.6); }
            if (rich() && r() < 0.4) on(r(-14, 14), h * 0.66, 'stain', r(5, 9), 24, 0.7); if (r() < 0.3) on(r(-12, 12), 11, 'ivy', 20, 24, 3.1); if (i < 2 && r() < 0.18) on(r(-14, 14), r(14, 34), 'scorch', 17, 17, 2.4, r(0, 6));
        }
        if (i < 4 && i) { const q = Math.round(TAU * R / 60); for (let j = 0; j < q; j++) { const a = (j + 0.5) / q * TAU, [x, z] = round(a, R + 2.3); stuck(flat, x, top - 0.9, z, { ry: a })('frieze', 24, 2); } }
        // Turrets with blue caps, one every so often
        const w = Math.max(5, Math.round(TAU * R / 118)); for (let j = 0; j < w; j++) {
            const a = (j + (i % 2 ? 0.5 : 0.25)) / w * TAU; if (i === 4 || Math.abs(turned(a)) < 0.2) continue; const [x, z] = round(a, R - 6), q = S(a), high = h * 0.5 + 15, c = { arc: [x, z, 6] }, roof = j % 3 ? 'cone' : 'copper', sides = n(14, 7);
            q.push(put(cyl(5.4, 6, high, 14, true), WHITE, x, top - h * 0.25 + 7, z, c), ...collar([[5.5, top + 10.6], [6.9, top + 12.2], [6.9, top + 14.4], [5, top + 14.4]], sides).map(g => put(g, CREAM, x, 0, z, c))); const t = tops[sector(a)].at(x, 0, z); t.drum(roof, 0, top + 13.6, 0, 7.9, 6, 2.6, sides).drum(roof, 0, top + 16.2, 0, 6, 0.15, 11.6, sides);
            balls.push(put(orb(0.9, 8), GOLD, x, top + 28, z), put(cyl(0.14, 0.2, 5, 5), GOLD, x, top + 30.6, z)); if (j % 2 === 0) flags.push([x, top + 32, z, a, 1, [0xffffff, 0x6c8fc8][j / 2 % 2]]); const [u, v] = round(a, R - 0.3); stuck(flat, u, top + 6, v, { ry: a })(j % 2 ? 'slitLit' : 'slit', 2.4, 6, 0, 0, 0.35);
        }
        // The houses, in two crooked rows, taller ones behind; here and there a tree
        if (roofs) for (const [row, off] of [[0, 24], [1, 43]]) { let a = r(0, 0.1); while (a < TAU - 0.07) { const wide = r(9, 16), high = Math.min(roofs - 6, r(7, 11)) * (row ? 1.16 : 0.92), d = R - off + r(-2, 2), [x, z] = round(a, d), id = Math.floor(r(0, 60)), deep = r(9, 13), lean2 = r(-0.12, 0.12), green = r() < 0.07; if (!(i === 2 && Math.abs(turned(a)) < 0.17)) { if (green) L.trees.push([x, top, z, r(0, TAU), r(0.85, 1.15)]); else { const burnt = FIRES.some(([b, tier, o]) => tier === i && Math.hypot(...[round(b, R - o)].flatMap(([u, v]) => [u - x, v - z])) < 13); house(Q[sector(a)], x, top, z, a + lean2, wide, deep, high, id, burnt ? BURNT : [0xffffff, 0xf6ece0, 0xe8e6ea, 0xfff6e8][id % 4], roofs); } } a += (wide + r(0.6, 3)) / d; } }
        // A stair and an arch up to the next terrace, each time on the other side
        if (i < 4) { const next = T[i + 1], s = i % 2 ? 1 : -1, a0 = s * 0.42, rise = next.top - top, steps = n(26, 14); for (let j = 0; j < steps; j++) { const a = a0 + s * j * (156 / steps) / next.r, [x, z] = round(a, next.r + 5.4), high = (j + 1) / steps * rise; S(a).push(put(taper(160 / steps + 0.6, high, 9, 1), j % 2 ? CREAM : WHITE, x, top + high / 2, z, { ry: a })); if (rich() && j % 3 === 0) { const [u, v] = round(a, next.r + 9.6); S(a).push(put(taper(1.4, high + 3.6, 1.4, 0.9), GREY, u, top + (high + 3.6) / 2, v, { ry: a })); } } }
    });
    return { balls, flags };
}

/** A round tower's crown: corbels, a walk, and merlons with gaps between them. */
function crown(out, x, z, R, top, count) {
    const c = { arc: [x, z, R] }; out.push(...collar([[R, top - 7], [R + 2.4, top - 4], [R + 2.4, top + 1.4], [R + 0.6, top + 1.4], [R + 0.6, top]], n(28, 10)).map(g => put(g, CREAM, x, 0, z, c))); if (rich()) for (let k = 0; k < count * 2; k++) { const a = (k + 0.5) / count * Math.PI; out.push(put(taper(1.8, 4, 2.6, 1.05, 1.5), GREY, x + Math.sin(a) * (R + 0.8), top - 6, z + Math.cos(a) * (R + 0.8), { ry: a })); }
    for (let k = 0; k < count; k++) { const a = k / count * TAU, u = x + Math.sin(a) * (R + 1.5), v = z + Math.cos(a) * (R + 1.5); out.push(put(taper(5, 3.6, 2, 0.98), k % 2 ? WHITE : CREAM, u, top + 3.2, v, { ry: a })); if (rich()) out.push(put(taper(5.5, 1, 2.6, 0.6, 0.3), GREY, u, top + 5.5, v, { ry: a })); }
}
function gatehouse(L, flat, Q, gold) {
    const S = L.stone[0], z = GATE.z, face = z + 8;
    for (const s of [-1, 1]) {
        const x = s * GATE.side, c = { arc: [x, z, GATE.tower] }; S.push(put(cyl(GATE.tower, GATE.tower + 1, GATE.high, 30, true), WHITE, x, GATE.high / 2, z, c), ...collar([[GATE.tower + 3, 0], [GATE.tower + 2.6, 5], [GATE.tower + 1, 7]], n(30, 10)).map(g => put(g, GREY, x, 0, z, c)), ...collar([[GATE.tower + 0.2, 48.6], [GATE.tower + 1.1, 49.4], [GATE.tower + 1.1, 50.4]], n(30, 10)).map(g => put(g, CREAM, x, 0, z, c))); crown(S, x, z, GATE.tower, GATE.high, 11); L.pave.push(put(new THREE.CircleGeometry(GATE.tower + 1, n(24, 8)).rotateX(-Math.PI / 2), 0x9a9082, x, GATE.high, z));
        const on = (a, y, name, w, h, out = 0.5) => stuck(flat, x + Math.sin(a) * (GATE.tower + 0.6 + out), y, z + Math.cos(a) * (GATE.tower + 0.6 + out), { ry: a })(name, w, h, 0, 0, 0, { bend: GATE.tower + 0.6 + out }); for (let k = 0; k < 4; k++) on(k * TAU / 4 + 0.4, 53, 'frieze', TAU * (GATE.tower + 0.8) / 4, 4, 0.1);
        for (const [y, a, lit] of [[20, 0.3 * s, 1], [37, 0, 0], [70, -0.4 * s, 1], [70, 0.5 * s, 0], [34, 0.95 * s, 1]]) on(a, y, lit ? 'slitLit' : 'slit', 3.6, 10); if (rich()) { on(0.7 * s, 13, 'ivy', 17, 22, 1); on(-0.1 * s, 64, 'stain', 7, 26, 0.3); on(0.55 * s, 52, 'stain', 8, 30, 0.3); }
    }
    const w = GATE.wide / 2, h = GATE.tall, curve = Array.from({ length: n(14, 8) + 1 }, (_, k, q = n(14, 8)) => [Math.cos(k / q * Math.PI) * w, h - w * 0.8 + Math.sin(k / q * Math.PI) * w * 0.8]), shape = new THREE.Shape([[-22, 0], [-22, 62], [22, 62], [22, 0], [w, 0], ...curve, [-w, 0]].map(q => new THREE.Vector2(...q)));
    S.push(put(new THREE.ExtrudeGeometry(shape, { depth: 20, bevelEnabled: false }), WHITE, 0, 0, z - 12), put(taper(46, 4, 24, 1.03, 1.06), CREAM, 0, 62, z - 3)); for (const x of [-18, -12, -6, 0, 6, 12, 18]) { if (Math.abs(x) % 12 === 0) S.push(put(taper(5, 4, 2.2, 0.98), WHITE, x, 66, z + 8.6), put(taper(5.5, 1, 2.8, 0.6, 0.3), GREY, x, 68.5, z + 8.6)); if (rich()) S.push(put(taper(2, 4.4, 2.4, 1.05, 1.5), GREY, x + 3, 57.6, face + 1)); }
    for (let k = 0; k < curve.length - 1; k++) { const [a, b] = [curve[k], curve[k + 1]], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(a[0] - b[0], a[1] - b[1]); S.push(put(taper(l * 1.18, k === (curve.length >> 1) ? 5.4 : 4, 2.2, 1.1), k % 2 ? CREAM : GREY, mx * 1.13, my + 1.7 * Math.sin(Math.PI * (k + 0.5) / (curve.length - 1)), face + 0.6, { rz: Math.atan2(a[1] - b[1], a[0] - b[0]) })); } // the stones of the arch
    for (const s of [-1, 1]) { S.push(put(taper(4, 24, 3, 0.9), CREAM, s * (w + 2.4), 12, face + 1)); for (const d of [-7.4, 7.4]) S.push(put(taper(1.6, 9, 3.4, 0.8), OAK, s * 13 + d, 68, z + 9)); }
    Q[0].at(0, 0, 0).quad('passage', [-w, 0, z - 13.2], [w, 0, z - 13.2], [w, h, z - 13.2], [-w, h, z - 13.2]); const on = stuck(flat, 0, 0, face, {}); on('crest', 12.6, 14, 0, 50, 0.4); for (const s of [-1, 1]) { on('slitLit', 3, 8, s * 15, 52, 0.4); on('stain', 7, 26, s * 10, 46, 0.5); }
    gold.push(put(hoop(8.4, 0.5, 6, 28), GOLD, 0, 50.6, face + 0.5));
    for (const { a, r: R, top } of FIELD.slings) { const [x, v] = round(a, R), c = { arc: [x, v, 25] }, low = R < 300 ? 82 : 0, out = L.stone[a < 0 ? 5 : 0]; out.push(put(cyl(25, 27.4, top - low, 34, true), WHITE, x, (top + low) / 2, v, c), ...collar([[29, low], [28.4, low + 6], [26.6, low + 8]], n(30, 10)).map(g => put(g, GREY, x, 0, v, c))); crown(out, x, v, 25, top, 17); L.pave.push(put(new THREE.CircleGeometry(25.8, n(30, 10)).rotateX(-Math.PI / 2), 0x9a9082, x, top + 0.05, v)); for (let k = -2; k <= 2; k++) { const q = a + k * 0.55; stuck(flat, x + Math.sin(q) * 26.4, low + (top - low) * 0.6, v + Math.cos(q) * 26.4, { ry: q, rx: -0.04 })(k % 2 ? 'slit' : 'slitLit', 3.4, 9.6); } for (let k = 0; k < 6; k++) { const q = k * TAU / 6; stuck(flat, x + Math.sin(q) * 25.5, top - 9.6, v + Math.cos(q) * 25.5, { ry: q })('frieze', 26.4, 2.6, 0, 0, 0, { bend: 25.5 }); } }
}

/** The fourth terrace is the kings' garden, the fifth their court. */
function court(group, L, flat, gold) {
    const out = L.stone, C = T[4], D = T[3], r = stream(91), S = a => out[Math.floor(((turned(a) + TAU) % TAU) / TAU * SECTORS) % SECTORS], lawn = [], beds = [], hedge = [];
    for (const { a, r: R } of KING.lamps) { const [x, z] = round(a, R), c = { arc: [x, z, 5] }; S(a).push(put(lathe([[8.6, 0], [8, 3], [6, 5], [4.6, 11], [3.6, KING.spire - 12]], 16), WHITE, x, 172, z, c), put(lathe([[3.6, KING.spire - 12], [6.4, KING.spire - 5], [7.2, KING.spire - 3], [7.2, KING.spire], [0, KING.spire]], 16), CREAM, x, 172, z, c)); gold.push(put(hoop(4.4, 0.5, 6, 20), GOLD, x, 172 + KING.spire - 12, z, { rx: Math.PI / 2 }), put(hoop(7.2, 0.4, 6, 24), GOLD, x, 172 + KING.spire - 1.6, z, { rx: Math.PI / 2 })); for (let k = 0; k < 4; k++) { const [s, q] = [Math.sin(k * TAU / 4), Math.cos(k * TAU / 4)]; S(a).push(put(limb([[s * 12, 0, q * 12], [s * 9, 16, q * 9], [s * 3.4, 29, q * 3.4]], [1.8, 1.3, 1], 7, 6), CREAM, x, 172, z), put(taper(3.4, 5, 3.4, 0.7), GREY, x + s * 12, 174, z + q * 12)); } }
    const spire = a => KING.lamps.some(o => Math.abs(turned(a - o.a)) < 0.17), stair = a => turned(a) > 0.36 && turned(a) < 2.2;
    for (let k = 0; k < 16; k++) { const a0 = k / 16 * TAU + 0.03, a1 = (k + 1) / 16 * TAU - 0.03; lawn.push(put(new THREE.RingGeometry(stair((a0 + a1) / 2) ? 106 : 97, 121, n(8, 3), 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2), 0xa8b878, CITY.x, D.top + 0.25, CITY.z), put(new THREE.RingGeometry(126, 139, n(8, 3), 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2), 0x9cb070, CITY.x, D.top + 0.25, CITY.z)); const a = (a0 + a1) / 2; if (!spire(a)) { const [x, z] = round(a, 132); L.cypress.push([x, D.top, z, a, [1, r(0.85, 1.1), 1]]); } for (const q of [a0 + 0.06, a1 - 0.06]) if (!spire(q)) { const [x, z] = round(q, 117); hedge.push(put(pad(5, 4.4, 5, 1.6), 0x5c7a44, x, D.top + 2.2, z, { ry: q })); } if (k % 2 && !spire(a) && !stair(a)) { const [x, z] = round(a, 109); L.trees.push([x, D.top, z, a, 1.15]); } for (let j = 0; j < (rich() ? 14 : 4); j++) { const q = r(a0, a1), d = r(127, 138), [x, z] = round(q, d); beds.push([x, D.top + 0.6, z, r(0, TAU), r(0.7, 1.3), [0xe8dcd0, 0xc86a5a, 0xd8b050, 0x8a86c0][j % 4]]); } }
    const grass = new THREE.MeshLambertMaterial({ map: turf(), vertexColors: true }), g = new THREE.Mesh(worked([...lawn, ...hedge], 20, null), grass); g.receiveShadow = true; group.add(g); group.add(lay(cone(0.7, 1.3, 5).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: 0xd8d8d8 }), beds));
    // The court: a ring of columns under one beam, a floor with the city's bell, and the plinth
    for (let k = 0; k < 22; k++) { const a = (k + 0.5) / 22 * TAU, [x, z] = round(a, C.r - 7); if (Math.hypot(x - KING.tower.at[0], z - KING.tower.at[2]) < 20) continue; S(a).push(put(cyl(1.25, 1.5, 10, 12, true), WHITE, x, C.top + 5.8, z, { arc: [x, z, 1.5] }), put(taper(4, 1.2, 4, 0.8), GREY, x, C.top + 0.6, z, { ry: a }), put(taper(2.6, 1.4, 2.6, 1.5), CREAM, x, C.top + 11.2, z, { ry: a })); if (Math.hypot(...[round(a + TAU / 22, C.r - 7)].flatMap(([u, v]) => [u - KING.tower.at[0], v - KING.tower.at[2]])) >= 20) for (const q of collar([[C.r - 5, C.top + 11.9], [C.r - 4.6, C.top + 14], [C.r - 9.4, C.top + 14], [C.r - 9, C.top + 11.9], [C.r - 5, C.top + 11.9]], n(3, 1), a, TAU / 22)) S(a).push(put(q, CREAM, CITY.x, 0, CITY.z, { arc: [CITY.x, CITY.z, C.r] })); }
    stuck(flat, CITY.x, C.top + 0.1, CITY.z, { rx: -Math.PI / 2 })('court', 122, 122); const K = [0, CITY.z], c = { arc: [...K, 26] }, H = C.top, top = KING.stone;
    for (const q of collar([[33, H], [33, H + 1.6], [30.6, H + 1.6], [30.6, H + 3.2], [28.4, H + 3.2], [28.4, H + 5], [26, H + 5], [25, H + top - 2.4], [26.6, H + top - 1.2], [26.6, H + top], [0.1, H + top]], n(44, 16))) out[3].push(put(q, CREAM, 0, 0, CITY.z, c)); for (let k = 0; k < 4; k++) { const q = k * TAU / 4; stuck(flat, Math.sin(q) * 25.9, H + 7.6, CITY.z + Math.cos(q) * 25.9, { ry: q })('frieze', 40.4, 3.4, 0, 0, 0, { bend: 25.9 }); } gold.push(put(hoop(26.6, 0.5, 6, 60), GOLD, 0, H + top - 0.6, CITY.z, { rx: Math.PI / 2 }));
}

function trees(group, { trees: list, cypress }) {
    const cards = foliage(n(26, 9), rich() ? 0.42 : 0.66), leaf = (key, lean) => sway(new THREE.MeshLambertMaterial({ map: leaves(), alphaTest: 0.45, side: THREE.DoubleSide }), key, `transformed.x += ${lean} * sin(uTime * 1.2 + foot.x * 0.1 + position.y * 2.0);`, s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); });
    const puffs = list.flatMap(([x, y, z, a, k], i) => [[0, 9.4, 0, 4.4], [1.9, 7.6, 1, 3.1], [-2, 7.8, -0.7, 3.2]].map(([u, v, w, s]) => [x + (u * Math.cos(a) + w * Math.sin(a)) * k, y + v * k, z + (w * Math.cos(a) - u * Math.sin(a)) * k, a + v, s * k, [0x6c8a48, 0x7c9450, 0x5c7c44][i % 3]])), spires = cypress.flatMap(([x, y, z, a, s]) => [[5, 2.6, 5], [11, 2.5, 5.4], [17, 1.6, 5]].map(([v, w, h]) => [x, y + v * s[1], z, a + v, [w, h, w], 0x44663e]));
    group.add(lay(cards, leaf('leaf', '0.05'), [...puffs, ...spires], { cell: 400, shadow: fine() }));
    group.add(lay(worked([beam(limb([[0, 0, 0], [0.3, 3, 0], [0, 7.6, 0.2]], [0.9, 0.6, 0.4], 5, 6), 0x6a5038)], 6), new THREE.MeshLambertMaterial({ vertexColors: true }), list)); if (rich()) group.add(lay(orb(1, 8), new THREE.MeshLambertMaterial({ color: raw(0x34482a) }), [...puffs, ...spires].map(([x, y, z, a, s]) => [x, y, z, a, Array.isArray(s) ? s.map(v => v * 0.68) : s * 0.68])));
}
/** A flag on a pole that stands at the origin: `l` long, flying to +x. */
export function flag(l, h, k = 6) { const g = new THREE.PlaneGeometry(l, h, rich() ? k : 3, 1).translate(l / 2, 0, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) * (1 - 0.55 * P.getX(i) / l)); return g; }
export const flying = (key, l) => sway(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), key, `float q = position.x / ${l.toFixed(1)}; transformed.z += q * ${(l * 0.17).toFixed(2)} * sin(uTime * 6.0 - q * 6.0 + foot.x * 0.3); transformed.y -= q * q * ${(l * 0.1).toFixed(2)};`);

export function buildCity(group, flat = []) {
    const L = { stone: Array.from({ length: SECTORS }, () => []), pave: [], trees: [], cypress: [] }, gold = [], Q = Array.from({ length: SECTORS }, () => quilt(TOWN)), { balls, flags } = walls(L, flat, Q, Q);
    gatehouse(L, flat, Q, gold); court(group, L, flat, gold); fortress(group, L); trees(group, L);
    const look = glowing(new THREE.MeshLambertMaterial({ map: town(), vertexColors: true }), 0.75); for (const q of Q) { const m = new THREE.Mesh(q.geometry(), look); m.castShadow = m.receiveShadow = true; group.add(m); }
    const pics = pictures(flat, PICS); glowing(pics.material, 0.75); pics.name = 'on the walls'; group.add(pics);
    const shine = new THREE.Mesh(worked([...gold, ...balls], 20), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35 })); shine.geometry.deleteAttribute('uv'); group.add(shine);
    group.add(lay(flag(9, 3.4), flying('flag', 9), flags.map(([x, y, z, , s, c], i) => [x, y, z, -0.5 + 0.12 * Math.sin(i), s, c])));
}
