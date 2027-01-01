/**
 * The stream after the storm: a meadow in the sun that has just come back, everything still wet, a rainbow over it. Here is what people and the storm
 * have left there, and where it all comes together. The ground is streamLand.js, what grows on it streamGrowth.js, the surface streamWater.js, the
 * pictures streamPaint.js, what stirs by itself streamLife.js; what moves in the mission is in streamModels.js, the course of the stream and all heights
 * in streamMap.js.
 *
 *   buildStream   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Nothing three.js is built when this module loads.
 */
import { groundLevel as F } from '../../config.js';
import { kitMaterial } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { cyl, inside, stream as random, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { capture, shiny } from './bathroomShine.js';
import { woodGrain } from './grainKit.js';
import { reflectShore } from './lakeWater.js';
import { halves, lists, piece, pictures } from './lookKit.js';
import { buildGrowth, dry } from './streamGrowth.js';
import { buildLand, groundAt } from './streamLand.js';
import { DAM_S, GATE_S, SAMPLES, STREAM_MAP, at, restLevel, wayAt, widthAt } from './streamMap.js';
import { PICS, rock } from './streamPaint.js';
import { EYE } from './streamShade.js';
import { streamWater } from './streamWater.js';

const TAU = Math.PI * 2, OAK = 0xb08a5c, DARK = 0x7c5f42, GREY = 0xa59a84, ROPE = 0xcab684, STEEL = 0xa4aeb4, MOSS = 0x7c9448, both = fn => { for (const s of [-1, 1]) fn(s); };

/** The culvert the stream comes out of, and the footbridge before it. */
function bridge(L) {
    const fine = quality().detail, r = random(71), y = restLevel(0), way = wayAt(0), [x, z] = at(0), back = d => [x - Math.sin(way) * d, z - Math.cos(way) * d], n = (a, b) => (fine ? a : b), BRICK = [0xb4745a, 0xa4644c, 0xc08468, 0x98604c];
    let [bx, bz] = back(92), t = piece(L, bx, y, bz, { ry: way });
    // A wall of old bricks with an arch of them on end round the pipe, a coping of stone, moss
    const rows = n(10, 5), h = 110 / rows; for (let j = 0; j < rows; j++) { const v = -28 + h * (j + 0.5), many = n(12, 7), w = 236 / many; for (let i = -1; i < many; i++) { const u = (i + (j % 2 ? 0.5 : 1)) * w - 118; if (Math.abs(u) > 118 || Math.hypot(u, v - 20) < 44 + w * 0.3) continue; t.m(cushion(w - 1.6, h - 1.4, 30 + r(-1, 1.6), 2), BRICK[Math.floor(r(0, 4))], u, v, -8); } } t.m(cushion(232, 108, 22, 2), 0x8c8476, 0, 26, -16);
    const ring = n(26, 14); for (let i = 0; i < ring; i++) { const a = i / ring * TAU; t.m(cushion(TAU * 51 / ring - 1.4, 15, 37, 1.6), BRICK[i % 4], Math.sin(a) * 51, 20 + Math.cos(a) * 51, -6, { rz: -a }); } t.m(cyl(45, 45, 4, n(30, 16)), 0x11191a, 0, 20, 5, { rx: Math.PI / 2 });
    for (let i = 0; i < 5; i++) t.m(cushion(49, 9, 44, 3), 0xb8b2a2, -100 + i * 50, 87, -9, { rz: r(-0.01, 0.01) }); for (let i = 0; i < n(13, 6); i++) t.m(ball(1, 8), [MOSS, 0x66803c][i % 2], -110 + i * n(18, 40), 92, 4 + (i % 3) * 3, { sx: r(8, 15), sy: 3.4, sz: 8 });
    for (let i = 0; i < n(9, 0); i++) t.m(tube([[-90 + i * 23, 90, 14], [-90 + i * 23 + r(-3, 3), 80, 17], [-88 + i * 23, 90 - r(18, 44), 15]], 1.3, 5, 4), MOSS);
    // The bridge: two beams, planks on them that have silvered, a rail of round wood
    [bx, bz] = back(-52); t = { ...piece(L, bx, y, bz, { ry: way }), cloth: inside(L.cloth, bx, y, bz, { ry: way }) }; const arch = u => 62 - (u / 112) ** 2 * 12;
    for (let i = 0; i < 17; i++) { const u = (i - 8) * 14; t.w(cushion(12.8, 5.4, 60 + r(-2, 2), 1.6), [0xb5a88e, 0xa69a82, 0xc0b296, GREY][i % 4], u, arch(u), 0, { ry: ((i * 7) % 5 - 2) * 0.012, rz: -u * 0.0009 }); if (fine) both(q => both(k => t.s(new THREE.CylinderGeometry(0.9, 0.9, 0.8, 5), 0x6c5a4a, u + k * 3, arch(u) + 3, q * 25))); }
    both(q => { t.w(tube([[-120, 46, q * 24], [0, 58, q * 24], [120, 46, q * 24]], 4.8, 12, n(9, 6)), DARK); t.w(tube([[-118, 84, q * 27], [0, 97, q * 27], [118, 84, q * 27]], 3.4, 12, n(8, 5)), OAK); t.w(tube([[-112, 68, q * 27], [0, 80, q * 27], [112, 68, q * 27]], 2.2, 12, n(7, 4)), OAK); for (let i = 0; i < 6; i++) { const u = -100 + i * 40, b = 76 - (u / 100) ** 2 * 11; t.w(cyl(3.2, 3.8, 46, n(9, 6)), DARK, u, b, q * 27); t.w(ball(3.4, 8), GREY, u, b + 23, q * 27, { sy: 0.5 }); if (fine) t.m(new THREE.TorusGeometry(4.4, 1, 4, 12), ROPE, u, b + 17, q * 27, { rx: Math.PI / 2 - 0.2 }); } both(k => t.w(cyl(6, 7, 96, n(10, 6)), DARK, k * 112, 20, q * 24)); });
    // Whoever built the gate is not far: wellingtons on the planks, a jacket over the rail, a lunch tin
    for (const q of [0, 1]) { const o = piece(L, bx, y + 65, bz, { ry: way }), u = 40 + q * 13, a = q * 0.25; o.p(lathe([[4.4, 2], [4.6, 8], [4.8, 20], [5.6, 24], [6, 25], [5.2, 25], [4.2, 10], [0, 4]], n(16, 9)), 0xe2b82e, u, 0, -3, { ry: a }); o.p(ball(1, n(14, 8)), 0xe2b82e, u + a * 4, 3.4, 4, { sx: 5, sy: 4, sz: 8, ry: a }); o.p(cushion(9.6, 2.4, 21, 1), 0x6a4a30, u + a * 2, 1.2, 1.4, { ry: a }); o.p(new THREE.TorusGeometry(5.7, 0.9, 5, n(16, 9)), 0xf2d870, u, 23.4, -3, { rx: Math.PI / 2 }); }
    const red = 0xc2472e, hang = (k, c) => { const g = new THREE.PlaneGeometry(46, 46, n(12, 5), n(10, 5)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = 0.5 - p.getY(i) / 46, d = Math.max(0, v - 0.1); p.setXYZ(i, u * (1 + 0.14 * v), (v < 0.1 ? 3.6 : 3.6 - d * (k > 0 ? 40 : 30)) - 1.6 * Math.cos(u * 0.13) * v, k * (v < 0.1 ? v * 40 : 4 + 2.4 * Math.sin(u * 0.34) * d)); } g.computeVertexNormals(); t.cloth(g, c, -42, arch(-42) + 33, 27); }; hang(1, red); hang(-1, 0xa83c28); both(s => t.cloth(tube([[-42 + s * 24, arch(-42) + 30, 30], [-42 + s * 30, 70, 33], [-42 + s * 28, 54, 32]], 4, 8, n(8, 5)), 0xb63f2a)); for (let i = 0; i < 3; i++) t.s(ball(1.1, 6), 0xe8c050, -42, 86 - i * 9, 33.6 + i * 0.2);
    t.p(cushion(20, 9, 13, 3), 0x4a86a8, 78, arch(78) + 7, 8, { ry: 0.3 }); t.s(tube([[72, arch(78) + 12, 8], [78, arch(78) + 18, 8], [84, arch(78) + 12, 8]], 0.8, 8, 4), STEEL);
}

/** A board on two posts, `name` of PICS on it, looking along `turn`. */
function board(L, s, c, turn, name, w, h, up = 30) { const [x, z] = at(s, c), y = groundAt(x, z), t = piece(L, x, y, z, { ry: turn, rz: 0.03 }); both(k => { t.w(cyl(2.8, 3.4, up + h + 14, 8), DARK, k * w * 0.36, (up + h) / 2 - 4, -3.4); }); t.w(cushion(w + 5, h + 5, 3.4, 1.4), OAK, 0, up + h / 2, 0); t.stick(name, w, h, 0, up + h / 2, 2.1); t.w(cushion(w + 12, 3.4, 9, 1.4), GREY, 0, up + h + 5, 0); }

function works(L) {
    const fine = quality().detail, r = random(77), n = (a, b) => (fine ? a : b), END = SAMPLES.s.at(-1);
    board(L, 520, widthAt(520) + 44, wayAt(520) + Math.PI - 0.5, 'frogs', 46, 30, 22); board(L, DAM_S - 60, -widthAt(DAM_S - 60) - 62, wayAt(DAM_S - 60) + Math.PI + 0.45, 'site', 68, 46, 26);
    // How high it stands today; the mother's notice on a post
    { const s = GATE_S - 46, c = -widthAt(s) + 9, [x, z] = at(s, c), t = piece(L, x, restLevel(s), z, { ry: wayAt(s) + Math.PI - 0.35 }); t.w(cushion(13, 104, 4, 1), GREY, 0, 12, 0); t.stick('gauge', 11, 75, 0, 24, 2.4); }
    { const s = GATE_S + 190, [x, z] = at(s, widthAt(s) + 30), t = piece(L, x, groundAt(x, z), z, { ry: wayAt(s) + Math.PI - 0.5 }); t.w(cyl(3.6, 4.6, 62, 8), DARK, 0, 28, 0); t.stick('notice', 20, 25, 0, 42, 5); t.s(ball(0.9, 5), STEEL, 0, 53, 5.2); }
    // Torn branches on the banks, the wood white where they broke; leaves still on them
    for (let i = 0; i < 26; i++) {
        const s = r(200, END - 100), [x, z] = at(s, (i % 2 ? 1 : -1) * (widthAt(s) + r(16, 60))); if (!dry(x, z, 14) || (!fine && i % 2)) continue;
        const l = r(26, 64), t = piece(L, x, groundAt(x, z) + 4, z, { ry: r(0, 6), rx: r(-0.1, 0.1) }), twig = (a, b, c, w) => t.w(tube([a, b, c], w, n(6, 3), n(7, 4)), [0x8a6c4c, 0x9c8468][i % 2]); twig([-l, 0, 0], [0, 3, 2], [l, 1, 8], 3.4); twig([l * 0.1, 3, 3], [l * 0.35, 13, 9], [l * 0.7, 19, 20], 1.9); twig([-l * 0.3, 1, 0], [-l * 0.1, 7, -9], [l * 0.1, 8, -22], 1.6); t.w(new THREE.ConeGeometry(3.3, 11, n(7, 5)), 0xe8d4a4, -l - 4, 0, 0, { rz: Math.PI / 2 });
        for (let k = 0; k < n(13, 5); k++) { const u = r(0.1, 1), a = r(0, TAU), g = new THREE.CircleGeometry(1, 5).scale(n(4.4, 7), n(2.2, 3.5), 1); t.m(g, [0x9cb450, 0x86a048, 0xc0b858][k % 3], l * (0.3 + u * 0.6), 3 + 15 * u * r(0.3, 1), 20 * u * r(-0.3, 1), { rx: -1.2 + r(-0.5, 0.5), ry: a, rz: a }); }
    }
    // An umbrella turned inside out, a hat that has come a long way, a shutter
    { const [x, z] = at(3300, widthAt(3300) + 150), t = piece(L, x, groundAt(x, z) + 30, z, { rz: 1.9, ry: 0.6 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, g = new THREE.SphereGeometry(52, n(4, 2), n(6, 3), a, TAU / 8, 0, 1.15); t.p(g, i % 2 ? 0x3c6ea8 : 0xe8e2d0, 0, -10, 0, { sy: 0.8 }); if (fine) t.s(tube(Array.from({ length: 5 }, (_, k) => { const q = 1.17 * k / 4; return [-Math.cos(a) * Math.sin(q) * 52, Math.cos(q) * 41.6 - 11, Math.sin(a) * Math.sin(q) * 52]; }), 0.7, 6, 4), STEEL); } t.s(cyl(1.2, 1.2, 96, 7), STEEL, 0, -12, 0); t.w(tube([[0, -58, 0], [0, -68, 0], [7, -74, 0], [14, -68, 0], [14, -62, 0]], 2.2, 12, 7), DARK); }
    { const [x, z] = at(2660, -widthAt(2660) - 46), t = piece(L, x, groundAt(x, z) + 6, z, { ry: 1, rx: -1.25 }); for (let i = 0; i < 4; i++) t.w(cushion(11, 62, 2.6, 1), [0x5f9088, 0x6c9c92][i % 2], i * 11.6 - 17, 0, 0); both(s => t.w(cushion(46, 7, 3, 1), 0x4f8078, 0, s * 20, 2.4)); t.m(new THREE.CircleGeometry(5, 12), 0x39463a, 0, 6, 1.5); }
}

/** The arc over the wood, faint, with its paler twin turned round outside of it. */
function rainbow(group) {
    const arc = (r0, r1, flip, k) => { const g = new THREE.RingGeometry(r0, r1, 72, 8, 0.12, Math.PI - 0.24), P = g.attributes.position, C = []; const c = new THREE.Color(); for (let i = 0; i < P.count; i++) { let u = (Math.hypot(P.getX(i), P.getY(i)) - r0) / (r1 - r0); const a = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) * k * Math.min(1, P.getY(i) / 500); if (flip) u = 1 - u; c.setHSL(0.76 * (1 - u), 0.9, 0.55); C.push(c.r * a, c.g * a, c.b * a); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
    for (const g of [arc(1500, 1640, false, 0.42), arc(1800, 1910, true, 0.13)]) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(1500, F - 260, 2150); m.rotation.y = Math.PI + 0.62; m.renderOrder = -1; m.userData.noMirror = true; group.add(m); }
}

export function buildStream() {
    const group = new THREE.Group(), L = { ...lists(), cloth: [] }, sides = { side: THREE.DoubleSide, vertexColors: true }, grain = woodGrain(), cast = quality().shadows > 0, kit = (o, k) => shiny(kitMaterial({ flatShading: false, metalness: 0, ...sides, ...o }), k); group.name = 'toybox:stream'; grain.colorSpace = THREE.NoColorSpace;
    buildLand(group); buildGrowth(group); bridge(L); works(L);
    group.add(...halves(L.wood, new THREE.MeshLambertMaterial({ map: grain, ...sides }), 120, cast), ...halves(L.matt, new THREE.MeshLambertMaterial({ map: rock(), ...sides }), 70, cast), ...halves(L.cloth, new THREE.MeshLambertMaterial(sides), 1, cast), ...halves(L.paint, kit({ roughness: 0.3 }, 0.5), 1, cast), ...halves(L.metal, kit({ roughness: 0.34, metalness: quality().detail ? 0.7 : 0.15 }, 1), 1, false), pictures(L.flat, PICS));
    rainbow(group); reflectShore(group, { light: STREAM_MAP.sky.light, y: F + EYE }); capture(group, STREAM_MAP.sky, [], [], { from: [0, EYE + 60, 0], sharp: false });
    group.add(streamWater());
    return { group, blades: null };
}
