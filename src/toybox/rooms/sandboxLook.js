/**
 * What the farm sandbox looks like: the sandpit with its castle and the toys left in it, and grandpa's yard around it. The solids are in
 * toybox/places.js and are not changed here: what is drawn keeps to them, and what is only drawn lies flat on the sand, is thin, or stands
 * outside the edge of the flight. What it is all made with is in sandboxKit.js; what drives about in it in sandboxModels.js.
 *
 *   buildYard(arena, map)   → { group, blades: null }: the `build` of world/bedroom/index.js enterRoom. Hangs the tap's wheel on map.tap and
 *                           the piece of wall that will fall on map.breach, as rooms/sandbox.js wants them
 *   stepYard(s)             s seconds on: the wind in the leaves, the pinwheels, the butterflies, the sparrows, the stork
 *
 * Sizes: 1 m is 330 units. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { profile } from '../../core/meshkit.js';
import { keepDraws, offSeed } from '../../core/offSeed.js';
import { quality } from '../../core/quality.js';
import { reducedMotion } from '../../core/settings.js';
import { CHROME, CLOTH, GLASS, MATT, METAL, PLAIN, PLASTIC, RUBBER, TIN, BRICKS, CONCRETE } from '../../core/skins.js';
import { ball, block, contactShadows, cushion, cyl, mix, noise, sheet, speckle, stream, tube } from '../../world/roomKit.js';
import { TAP, tapPost, tapWheel } from '../models.js';
import { WIND, brickPaint, grid, leafPaint, mottled, plain, sandPaint, windy, woodPaint, workbench } from './sandboxKit.js';

const F = groundLevel, TAU = Math.PI * 2, UP = Math.PI / 2;
const SAND = 0xa98d5f, SAND_TOP = 0xb59a6b, WET = 0x8a6f48, TIMBER = 0xa9743f, OLD_TIMBER = 0x8a6040, CREAM = 0xcfc4a8, RED = 0xc23a30, BLUE = 0x2f6fc0, YELLOW = 0xd9a126, GREEN = 0x3f9450, DARK = 0x2a2624, STEEL = 0x99a3a9, WHITE = 0xd2cfc6;
const OLD_DRAWS = 1171; // how many objects the first look of this place made on the seeded stream (core/offSeed.js)

const lathe = (points, n = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.01), y)), n);
const ring = (r, t, n = 40, arc = TAU, sides = 8) => new THREE.TorusGeometry(r, t, sides, n, arc);
const flat = { rx: UP };
/** Push a surface in and out a little, as sand that was patted down by hand is. */
function patted(g, by = 1.4, size = 17) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = by * (2 * noise(x / size + y / 31 + 9, z / size + y / 23 + 9) - 1); p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k); } return g; }
const starShape = (r, inner, h, points = 5) => profile(Array.from({ length: points * 2 }, (_, i) => { const a = i / points * Math.PI + UP, q = i % 2 ? inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), h, Math.min(2, h * 0.3));

// --- The sand and the grass ------------------------------------------------------------------------------------------------------------
const PIT = 1500; // the painted square: the frame is 1300 across, and some of the sand has got out
function sandMap(size) {
    return plain(size, size, (c, w) => {
        const r = stream(23); c.fillStyle = '#9b8159'; c.fillRect(0, 0, w, w); c.scale(w / PIT, w / PIT); c.translate(PIT / 2, PIT / 2);
        const patch = (x, z, q, color, a) => { const g = c.createRadialGradient(x, z, 0, x, z, q); g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(x - q, z - q, 2 * q, 2 * q); };
        for (let i = 0; i < 90; i++) patch(r(-700, 700), r(-700, 700), r(60, 190), i % 2 ? '186,160,114' : '118,92,56', r(0.1, 0.26));
        // What the wind has left: short ripples, none of them straight
        for (let i = 0; i < 420; i++) { const x = r(-640, 640), z = r(-620, 620), l = r(26, 80), a = 0.35 + 0.5 * noise(x / 260 + 9, z / 260 + 9); for (const [d, s] of [[0, 'rgba(96,72,40,0.17)'], [3.4, 'rgba(214,190,146,0.24)']]) { c.strokeStyle = s; c.lineWidth = 3; c.beginPath(); c.moveTo(x - l * Math.cos(a), z - l * Math.sin(a) + d); c.quadraticCurveTo(x + r(-8, 8), z + r(-9, 9) + d, x + l * Math.cos(a), z + l * Math.sin(a) + d); c.stroke(); } }
        // Damp where the castle was built, and at its walls
        c.lineJoin = c.lineCap = 'round'; for (const [lw, a] of [[190, 0.1], [140, 0.13], [90, 0.18]]) { c.strokeStyle = `rgba(92,68,38,${a})`; c.lineWidth = lw; c.strokeRect(-190, -30, 380, 380); } c.fillStyle = 'rgba(92,68,38,0.16)'; c.fillRect(-190, -30, 380, 380);
        // A groove: its shade, and the light on its far edge
        const groove = (draw, lw = 6, k = 1) => { for (const [d, s, q] of [[lw * 0.55, `rgba(222,200,156,${0.55 * k})`, 1.25], [0, `rgba(84,60,32,${0.62 * k})`, 1]]) { c.save(); c.translate(d, d); c.strokeStyle = s; c.lineWidth = lw * q; c.beginPath(); draw(); c.stroke(); c.restore(); } };
        // The convoy's road round the castle: two ruts, and the treads in them
        const road = [[-283, -120], [0, -190], [283, -120], [290, 160], [278, 440], [0, 452], [-278, 440], [-285, 160]], n = road.length, on = new Path2D(); road.forEach(([x, z], i) => { const [a, b] = road[(i + 1) % n], [p, q] = road[(i + n - 1) % n]; if (!i) on.moveTo((x + p) / 2, (z + q) / 2); on.quadraticCurveTo(x, z, (x + a) / 2, (z + b) / 2); }); on.closePath();
        for (const [lw, s] of [[92, 'rgba(206,182,136,0.2)'], [62, 'rgba(98,74,42,0.3)'], [36, 'rgba(176,150,104,0.75)']]) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(on); }
        c.setLineDash([4, 6]); c.lineCap = 'butt'; for (const [lw, s] of [[60, 'rgba(70,50,26,0.36)'], [38, 'rgba(166,140,96,0.8)']]) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(on); } c.setLineDash([]); c.lineCap = 'round';
        // The toy rake went this way
        for (const [x, z, a, l] of [[330, -500, 0.5, 170], [-500, 330, 1.35, 130], [520, 250, 1.8, 120]]) { c.save(); c.translate(x, z); c.rotate(a); for (let i = -4; i <= 4; i++) groove(() => { c.moveTo(-l, i * 13); c.bezierCurveTo(-l / 3, i * 13 + 26, l / 3, i * 13 - 26, l, i * 13); }, 4.5, 0.8); c.restore(); }
        // Drawn with a finger: a sun with a face, a heart, a house
        c.save(); c.translate(-470, -500); groove(() => c.arc(0, 0, 44, 0, TAU), 7); groove(() => { for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; c.moveTo(Math.cos(a) * 58, Math.sin(a) * 58); c.lineTo(Math.cos(a) * (i % 2 ? 78 : 88), Math.sin(a) * (i % 2 ? 78 : 88)); } }, 7); groove(() => { c.moveTo(24, 6); c.arc(0, 6, 24, 0, Math.PI); }, 6); c.fillStyle = 'rgba(80,56,30,0.8)'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 15, -13, 5, 0, TAU); c.fill(); } c.restore();
        c.save(); c.translate(505, 480); c.rotate(0.3); groove(() => { c.moveTo(0, 40); c.bezierCurveTo(-70, -8, -36, -54, 0, -20); c.bezierCurveTo(36, -54, 70, -8, 0, 40); }, 7); c.restore();
        c.save(); c.translate(-200, 548); c.rotate(-0.12); groove(() => { c.rect(-44, -14, 88, 50); c.moveTo(-54, -14); c.lineTo(0, -52); c.lineTo(54, -14); c.moveTo(-10, 36); c.lineTo(-10, 6); c.lineTo(10, 6); c.lineTo(10, 36); }, 6); c.restore();
        // Whoever has been here: bare feet, a cat, a sparrow
        const step = (path, gap, off, print) => { let left = 1; for (let i = 0; i + 1 < path.length; i++) { const [x, z] = path[i], dx = path[i + 1][0] - x, dz = path[i + 1][1] - z, l = Math.hypot(dx, dz), a = Math.atan2(dz, dx); for (let d = gap / 2; d < l; d += gap, left = -left) { c.save(); c.translate(x + dx * d / l, z + dz * d / l); c.rotate(a); c.translate(0, left * off); print(left); c.restore(); } } };
        const press = (x, y, a, b, k = 1) => { for (const [d, s] of [[2.6, `rgba(224,202,158,${0.5 * k})`], [0, `rgba(86,62,34,${0.5 * k})`]]) { c.fillStyle = s; c.beginPath(); c.ellipse(x + d, y + d, a, b, 0, 0, TAU); c.fill(); } };
        step([[560, -560], [470, -200], [380, -40], [540, 160]], 96, 24, s => { press(-20, 0, 15, 12); press(0, -s * 3, 20, 9, 0.7); press(17, 0, 13, 15); for (let t = 0; t < 5; t++) press(35 - Math.abs(t - 1) * 2.6, s * (-12 + t * 6), t ? 3.6 : 5, t ? 3.2 : 4.4); });
        step([[-600, 120], [-360, 20], [-340, -180], [-120, -330], [80, -560]], 34, 8, () => { press(0, 0, 5.4, 6); for (const [x, y] of [[7, -6], [10, -2], [10, 3], [7, 7]]) press(x, y, 2.6, 2.2); });
        step([[250, 560], [400, 520], [470, 560], [590, 430]], 15, 4, () => groove(() => { for (const a of [-0.5, 0, 0.5]) { c.moveTo(0, 0); c.lineTo(8 * Math.cos(a), 8 * Math.sin(a)); } c.moveTo(0, 0); c.lineTo(-5, 0); }, 1.7, 0.9));
        speckle(c, PIT, PIT, (a, b) => r(a, b) - (b === PIT ? PIT / 2 : 0), 5200, ['rgba(84,60,30,0.5)', 'rgba(232,214,176,0.55)', 'rgba(130,100,60,0.5)', 'rgba(120,74,56,0.5)'], 0.6, 1.9);
        // Out over the frame: thinner and thinner, in crumbs
        c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; const o = PIT / 2, edge = 645; for (let i = 0; i < 30000; i++) { const s = i % 4, q = r(0, o - edge), k = q / (o - edge); if (r() > k * 3.4 + 0.12) continue; const a = r(-o, o), b = edge + q, e = r(1.5, 4.5) + 6 * k; c.beginPath(); c.arc(...[[a, b], [a, -b], [b, a], [-b, a]][s], e, 0, TAU); c.fill(); } c.lineWidth = 50; c.strokeStyle = '#000'; c.strokeRect(-o, -o, PIT, PIT);
    });
}
function grassMap() {
    const t = plain(512, 512, (c, w, h) => {
        const r = stream(31); c.fillStyle = '#b4b4b4'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 15000; i++) { const x = r(0, w), y = r(0, h), l = r(5, 15), a = r(-0.8, 0.8), k = i / 15000; c.strokeStyle = i % 7 ? `rgba(${90 + 165 * k | 0},${96 + 159 * k | 0},${76 + 130 * k | 0},0.6)` : 'rgba(40,50,24,0.5)'; c.lineWidth = r(0.7, 1.8); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + a * l * 0.3, y - l * 0.6, x + a * l, y - l); c.stroke(); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(27, 27); return t;
}
function ground(group, sandTile, fine, detail) {
    // The lawn: one tile over and over would show, so it is darker and drier in places
    const lawn = sheet(7000, 7000, new THREE.MeshStandardMaterial({ map: grassMap(), roughness: 1, metalness: 0, vertexColors: true }), 0, -1, 0), g = new THREE.PlaneGeometry(7000, 7000, 64, 64), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), lush = new THREE.Color(0x44682a), dry = new THREE.Color(0x7f8740), worn = new THREE.Color(0x8a7850);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = -p.getY(i), d = Math.max(Math.abs(x), Math.abs(z)); c.copy(lush).lerp(dry, Math.max(0, noise(x / 420 + 50, z / 420 + 50) * 1.3 - 0.35)).multiplyScalar(0.84 + 0.36 * noise(x / 150 + 70, z / 150 + 70)); if (d < 800) c.lerp(worn, 0.35 * Math.max(0, 1 - Math.abs(d - 690) / 120)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); lawn.geometry.dispose(); lawn.geometry = g; group.add(lawn);
    const map = sandMap(detail ? 2048 : 1024), bump = sandTile.clone(); map.anisotropy = 8; bump.repeat.set(PIT / 64, PIT / 64); bump.needsUpdate = true;
    group.add(sheet(PIT, PIT, new THREE.MeshStandardMaterial({ map, ...(fine && { bumpMap: bump, bumpScale: 2.2 }), roughness: 1, metalness: 0, alphaTest: 0.5 }), 0, 0, 0));
}

// --- The sandpit ----------------------------------------------------------------------------------------------------------------------
function frame(place) {
    const r = stream(41), nail = put => (x, y, z, t) => put(cyl(3, 3, 1.6, 10), 0x6a6258, METAL, x, y, z, t);
    for (const [x, z, len, turn] of [[0, -620, 1300, 0], [0, 620, 1300, 0], [-630, 0, 1200, UP], [630, 0, 1200, UP]]) {
        const put = place(x, 0, z, { ry: turn }), pin = nail(put), n = 3, l = len / n;
        for (let i = 0; i < n; i++) { const at = -len / 2 + (i + 0.5) * l, tone = () => mottled([0xa06d3c, 0x95653a, 0xa97746, 0x8c6038][Math.floor(r(0, 4))], { size: 90 }); put(block(l - 1.6, 25, 33), tone(), 'wood', at, 12.5, 0); put(block(l - 1.6, 23, 34), tone(), 'wood', at, 36.5, r(-0.6, 0.6)); put(block(l - 1.6, 7.6, 40), tone(), 'wood', at, 52.2, 0); for (const e of [-1, 1]) for (const s of [-1, 1]) { pin(at + e * (l / 2 - 16), 56, s * 11); for (const y of [13, 37]) pin(at + e * (l / 2 - 16), y, s * 17, flat); } }
    }
    // Sand blown up against the boards, highest where nobody sits
    const wall = (len, turn, x, z) => place(x, 0, z, { ry: turn })(grid(60, 5, (u, v) => { const s = (u - 0.5) * len, k = (1 - v) ** 2; return [s, 0.2 + k * (5 + 15 * noise(s / 90 + 60, turn * 5 + 3)), v * (30 + 22 * noise(s / 70 + 20, turn * 9 + 7))]; }), mottled(SAND_TOP), 'sand');
    wall(1220, 0, 0, -600); wall(1220, Math.PI, 0, 600); wall(1200, UP, -610, 0); wall(1200, -UP, 610, 0);
}
/** A heap with its foot run out: the visible cap of a solid ball, and some more. */
function mounds(place, solids) {
    for (const s of solids.filter(o => o.id?.startsWith('mound'))) {
        const [x, y, z] = s.c, d = F - y, foot = Math.sqrt(s.r * s.r - d * d), put = place(x, 0, z), seed = x * 0.01 + 30;
        put(grid(44, 13, (u, v) => { const a = -u * TAU, q = v * (foot + 34), cap = q < foot ? Math.sqrt(s.r * s.r - q * q) - d : 0, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, skirt = Math.abs(X) < 610 && Math.abs(Z) < 600 ? 8 * Math.max(0, 1 - Math.abs(q - foot) / 34) ** 2 : q > foot ? -4 : 0, k = 0.4 + 0.6 * Math.min(1, v * 3); return [Math.cos(a) * q, cap + skirt + 5 * k * Math.min(1, cap / 12) * (noise(Math.cos(a) * q / 26 + seed, Math.sin(a) * q / 26 + seed) - 0.5) + 0.15, Math.sin(a) * q]; }), mottled(SAND_TOP, { spread: 0.16, size: 34 }), 'sand');
        for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, q = foot + 6 + (i * 13 % 30); put(patted(ball(2 + (i * 7 % 5), 8), 0.8, 3), SAND, 'sand', Math.cos(a) * q, 1, Math.sin(a) * q); }
    }
}
/** A tower as it came out of the bucket: rings where the mould had them, a rim, a crown put on by hand. */
function tower(place, x, z, r, h, seed, stuck) {
    const put = place(x, 0, z), wide = r / 52, sand = mottled(SAND, { damp: 0.22, dry: 0.08, spread: 0.13 }), top = mottled(SAND_TOP, { dry: 0.1 });
    const side = [[r + 15, 0], [r + 7, 3], [r + 3, 10], [r + 1.2, 26], [r + 0.6, 44], [r + 3, 47], [r + 3, 52], [r + 0.4, 55]]; for (let y = 70; y < h - 42; y += 15) side.push([r + 0.3, y]); side.push([r, h - 40], [r + 2.4, h - 36], [r + 2.4, h - 33], [r + 0.4, h - 30], [r + 1, h - 24], [r + 6, h - 17], [r + 6.4, h - 6], [r + 4, h - 1], [r - 4, h], [r * 0.5, h + 0.6], [0, h + 0.8]);
    put(patted(lathe(side, 40), 1.5), sand, 'sand', 0, 0, 0, { ry: seed });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + seed; put(patted(cushion(19 * wide, 21, 14, 4.5), 1.2, 9), top, 'sand', Math.sin(a) * (r - 6), h + 8, Math.cos(a) * (r - 6), { ry: a, rz: 0.05 * Math.sin(i * 5) }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + seed + 0.5, y = h * (i % 2 ? 0.55 : 0.68), q = r + 0.4; put(cushion(9, 25, 4, 4), 0x4a3820, PLAIN, Math.sin(a) * q, y, Math.cos(a) * q, { ry: a }); put(cushion(16, 4, 5, 2), top, 'sand', Math.sin(a) * (q + 1), y - 15, Math.cos(a) * (q + 1), { ry: a }); } // slits, a sill under each
    for (let i = 0; i < 17; i++) { const a = i / 17 * TAU + seed, c = stuck[(i * 5 + Math.round(seed * 3)) % stuck.length]; put(ball(3.6, 7), c, PLASTIC, Math.sin(a) * (r + 2.8), 49.5, Math.cos(a) * (r + 2.8), { ry: a, sz: 0.5, sy: 0.8 }); } // pebbles pressed into the ring
    for (let i = 0; i < 12; i++) { const a = i * 2.4 + seed, q = r + 8 + (i * 7 % 16); put(patted(ball(1.8 + (i * 3 % 5) * 0.8, 7), 0.6, 3), sand, 'sand', Math.sin(a) * q, 1, Math.cos(a) * q); } // what has crumbled off
    put(tube([[0, h, 0], [0.6, h + 40, 0.4], [0, h + 76, 0]], 1.7, 6, 8), 0xb8925c, 'wood'); put(ball(3, 10), YELLOW, PLASTIC, 0, h + 77, 0);
}
function wall(place, { min, max }, { caps = true, along = max[0] - min[0] > max[2] - min[2] } = {}) {
    const w = max[0] - min[0], h = max[1] - F, d = max[2] - min[2], put = place((min[0] + max[0]) / 2, 0, (min[2] + max[2]) / 2), long = along ? w : d;
    put(cushion(w, h, d, 3), mottled(SAND, { damp: 0.2, dry: 0.08 }), 'brick', 0, h / 2, 0); put(patted(cushion(w + (along ? 0 : 5), 9, d + (along ? 5 : 0), 3.5), 0.8, 12), mottled(SAND_TOP), 'sand', 0, h - 3, 0);
    for (const s of [-1, 1]) put(grid(14, 3, (u, v) => { const q = (u - 0.5) * long, y = 9 * (1 - v) ** 2 * (0.5 + noise(q / 14 + min[0], s * 3 + min[2])), out = s * ((along ? d : w) / 2 + v * 15); return along ? [s * q, y + 0.2, out] : [out, y + 0.2, -s * q]; }), mottled(SAND, { damp: 0.1 }), 'sand'); // sand against its foot
    if (!caps) return; const n = Math.max(1, Math.round(long / 40)); for (let i = 0; i < n; i++) { const q = (i + 0.5) / n * long - long / 2; put(patted(cushion(along ? 21 : 32, 17, along ? 32 : 21, 4.5, 1), 1, 9), mottled(SAND_TOP, { dry: 0.1 }), 'sand', along ? q : 0, h + 8, along ? 0 : q); }
}
function castle(place, solids, { siege }) {
    const by = id => solids.find(s => s.id === id), stuck = [0x9a9488, 0xc8c0b4, 0x7d6f66, 0xb08a78, 0x8b979c];
    solids.filter(s => s.id?.startsWith('castle.tower')).forEach((s, i) => tower(place, s.cx, s.cz, s.r, s.y1 - F, i * 1.7, stuck)); const keep = by('castle.keep'); tower(place, keep.cx, keep.cz, keep.r, keep.y1 - F, 0.9, stuck);
    for (const s of solids) if (/^castle\.(wall|west|east)/.test(s.id ?? '')) wall(place, s);
    for (const z of [-30, 350]) { // over each gate: ice-cream sticks that bear it, a row of stones on edge, a scallop pressed in from both sides
        const s = by(`castle.arch.${z}`), put = place(0, 0, z), h = s.max[1] - s.min[1]; put(cushion(150, h, 44, 5), mottled(SAND, { dry: 0.1 }), 'brick', 0, 110 + h / 2, 0); put(patted(cushion(156, 8, 50, 3.5), 0.8, 12), mottled(SAND_TOP), 'sand', 0, 143, 0);
        for (const x of [-15, 0, 15]) put(cushion(140, 2.4, 11, 1.2), 0xb89a68, 'wood', 0, 109.6, x); for (const x of [-50, 0, 50]) put(patted(cushion(21, 17, 32, 4.5, 1), 1, 9), mottled(SAND_TOP, { dry: 0.1 }), 'sand', x, 150, 0);
        for (const f of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36; put(tube([[0, -11, 0], [Math.sin(a) * 9, -11 + Math.cos(a) * 11, 3.4], [Math.sin(a) * 16, -11 + Math.cos(a) * 23, 0.6]], 2.7, 8, 6), i % 2 ? 0xc49080 : 0xd0b4a0, PLASTIC, 0, 128, f * 22, { ry: f < 0 ? Math.PI : 0 }); }
        for (let i = 0; i < 9; i++) { const o = z < 0 ? -62 : 62; put(cushion(98 + (i * 5 % 9), 2, 10.4, 1), [0xbb9c68, 0xb09060, 0xc4a676][i % 3], 'wood', (i * 7 % 5) - 2, 1.4, o + (i - 4) * 11.6 * Math.sign(o), { ry: 0.02 * ((i * 3 % 5) - 2) }); } // a bridge of them on the sand
    }
    // The pole: a peeled stick with wire wound round it, for it is an aerial too
    const { x, z } = siege.pole, put = place(x, 0, z), coil = Array.from({ length: 90 }, (_, i) => { const a = i / 90 * TAU * 11; return [Math.cos(a) * 6, 60 + i, Math.sin(a) * 6]; });
    put(tube([[0, 0, 0], [0.8, 60, 0], [-0.6, 130, 0.6], [0, 190, 0]], 4.8, 24, 12), 0xa8804c, 'wood'); put(tube(coil, 0.9, 150, 4), 0xb5643a, METAL); put(tube([[6, 60, 0], [14, 30, 6], [22, 3, 14], [44, 2, 20]], 0.9, 24, 5), 0xb5643a, METAL); put(ball(9, 20), YELLOW, PLASTIC, 0, 196, 0); put(ring(6.4, 1.2, 20), STEEL, CHROME, 0, 186, 0, flat); put(patted(lathe([[34, 0], [27, 4], [15, 14], [7, 22], [0, 24]], 28), 1.6, 9), mottled(SAND, { damp: 0.1 }), 'sand');
}
/** Over the frame: a board up, a board across, a board down, with treads nailed on. */
function gangways(place, planks) {
    for (const { x, z, s } of planks) for (const [from, to, y0, y1] of [[160, 24, 0, 60], [24, -24, 60, 60], [-24, -132, 60, 0]]) {
        const len = Math.hypot(to - from, y1 - y0) + 3, tilt = Math.atan2(y1 - y0, to - from), put = place(x, (y0 + y1) / 2, z + s * (from + to) / 2, { rx: -s * tilt + (Math.abs(tilt) > UP ? Math.PI : 0) }); // up, across the frame, and down into the sand
        for (const e of [-1, 0, 1]) put(block(18.6, 5, len - Math.abs(e) * 3), mottled([0xa87a48, 0xb58652, 0x9c6e3e][e + 1], { size: 70 }), 'wood', e * 19.4, 0, 0);
        if (y0 !== y1) for (let k = 0.12; k < 1; k += 0.15) { put(block(54, 3.4, 5), OLD_TIMBER, 'wood', 0, 4, (k - 0.5) * len); for (const e of [-1, 1]) put(cyl(1.5, 1.5, 1, 8), STEEL, METAL, e * 19, 6, (k - 0.5) * len); }
    }
}
function toysLeft(place, solids) {
    const at = id => solids.find(s => s.id === id);
    { // The bucket: a starfish and a fish raised on its side, the handle folded down, sand in it
        const s = at('bucket'), put = place(s.cx, 0, s.cz, { ry: 0.9 }); put(lathe([[0, 2], [68, 2], [72, 0], [74, 4], [76, 30], [77.6, 32], [77.4, 36], [87, 146], [90, 148], [93, 152], [93, 158], [90, 161], [86, 160], [85, 150], [80, 146]], 56), RED, PLASTIC);
        for (const y of [44, 128]) put(ring(mix(77.4, 87, (y - 36) / 110) + 0.4, 1.8, 56), RED, PLASTIC, 0, y, 0, flat); put(patted(lathe([[86, 148], [70, 153], [40, 160], [14, 163], [0, 164]], 28), 2.4, 14), mottled(SAND_TOP), 'sand');
        for (const [a, c, big] of [[0, YELLOW, 1], [2.1, CREAM, 0], [4.2, YELLOW, 1]]) put(big ? starShape(26, 12, 5) : starShape(20, 9, 5, 6), c, PLASTIC, Math.sin(a) * 82, 86, Math.cos(a) * 82, { ry: a, rx: 0.09 });
        for (const e of [-1, 1]) put(cushion(16, 24, 9, 4), RED, PLASTIC, e * 92, 150, 0, { ry: UP }); put(tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [Math.cos(a) * 97, 150 - Math.sin(a) * 34, Math.sin(a) * 100]; }), 2.4, 40, 8), WHITE, CHROME); put(tube([[-22, 116.6, 97.6], [0, 116, 100], [22, 116.6, 97.6]], 6.4, 10, 12), YELLOW, PLASTIC);
    }
    { // The spade: a pressed blade, a turned handle, a grip
        const s = at('spade.handle'), put = place(s.cx, 0, s.cz); put(grid(18, 14, (u, v) => { const x = (u - 0.5) * 92, y = mix(64, -4, v) + (v > 0.8 ? 10 * (v - 0.8) * 5 * (2 * u - 1) ** 2 : 0); return [x, y, 5 - 9 * (2 * u - 1) ** 2 + 2.6 * Math.exp(-(((Math.abs(x) - 22) / 5) ** 2))]; }), BLUE, PLASTIC); put(grid(18, 14, (u, v) => { const x = (0.5 - u) * 92, y = mix(64, -4, v) + (v > 0.8 ? 10 * (v - 0.8) * 5 * (2 * u - 1) ** 2 : 0); return [x, y, 1 - 9 * (2 * u - 1) ** 2]; }), BLUE, PLASTIC); put(cushion(94, 7, 13, 3), BLUE, PLASTIC, 0, 64, 0); put(patted(lathe([[62, 0], [40, 7], [22, 15], [0, 18]], 28), 2, 12), mottled(SAND_TOP), 'sand');
        put(lathe([[16, 40], [17, 60], [14, 96], [11.6, 104]], 24), BLUE, PLASTIC); put(lathe([[10.6, 90], [11, 130], [10, 190], [10.8, 250], [11, 288]], 20), 0xa9743f, 'wood'); for (const y of [80, 94]) put(cyl(2.6, 2.6, 32, 10), STEEL, METAL, 0, y, 0, flat); put(cushion(76, 16, 18, 7), BLUE, PLASTIC, 0, 292, 0); for (const e of [-1, 1]) put(ball(9.4, 16), BLUE, PLASTIC, e * 34, 292, 0);
    }
    { // The watering can: enamel, with daisies on it and a dent
        const s = at('can'), put = place(s.cx, 0, s.cz), daisy = (a, y, q) => { const n = 9, k = 79.4 - (y - 10) * 0.105; for (let i = 0; i < n; i++) { const b = i / n * TAU; put(ball(q * 0.42, 6), WHITE, PLASTIC, Math.sin(a) * k + Math.cos(a) * Math.cos(b) * q * 0.7, y + Math.sin(b) * q * 0.7, Math.cos(a) * k - Math.sin(a) * Math.cos(b) * q * 0.7, { ry: a, sz: 0.3 }); } put(ball(q * 0.36, 10), YELLOW, PLASTIC, Math.sin(a) * (k + 1), y, Math.cos(a) * (k + 1), { ry: a, sz: 0.5 }); };
        put(lathe([[0, 3], [76, 3], [80, 0], [81, 5], [79, 9], [76, 40], [70, 100], [67, 124], [69, 127], [69, 130], [66, 131], [63, 129]], 52), GREEN, PLASTIC); for (const [y, q] of [[14, 79.4], [112, 69.4]]) put(ring(q, 1.8, 52), 0x2f7a40, PLASTIC, 0, y, 0, flat);
        put(new THREE.CylinderGeometry(64, 64, 2, 40, 1, false), 0x3a5f6a, GLASS, 0, 116, 0); put(grid(24, 6, (u, v) => { const a = -UP + (u - 0.5) * Math.PI, q = mix(66, 20, v); return [Math.sin(a) * q, 130 + 9 * Math.sin(v * Math.PI * 0.7), Math.cos(a) * q]; }), GREEN, PLASTIC); // the cover over half its mouth
        put(tube([[-66, 22, 0], [-92, 54, 0], [-116, 104, 0], [-136, 142, 0]], 9.6, 24, 16), GREEN, PLASTIC); put(tube([[-74, 96, 0], [-92, 98, 0], [-108, 96, 0]], 3, 8, 8), 0x2f7a40, PLASTIC); put(lathe([[0, 0], [10, 0], [22, 14], [23, 17], [21, 19], [0, 22]], 28), YELLOW, PLASTIC, -136, 140, 0, { rz: 0.75 }); for (let i = 0; i < 18; i++) { const a = i * 2.4, q = Math.sqrt(i) * 4.4, h = 22 - q * 0.21, out = Math.cos(a) * q; put(ball(1.3, 4), DARK, PLAIN, -136 - h * 0.68 + out * 0.73, 140 + h * 0.73 + out * 0.68, Math.sin(a) * q); }
        put(tube([[62, 118, 0], [92, 132, 0], [112, 96, 0], [100, 52, 0], [76, 30, 0]], 5.4, 36, 12), 0x2f7a40, PLASTIC); put(tube([[-40, 132, 0], [-30, 164, 0], [10, 172, 0], [44, 158, 0], [56, 130, 0]], 4.6, 30, 12), 0x2f7a40, PLASTIC); for (const [a, y, q] of [[2.6, 64, 17], [3.3, 44, 12], [3.7, 80, 14], [4.1, 36, 10], [0.4, 60, 16], [1, 38, 11], [5.6, 58, 14]]) daisy(a, y, q);
    }
    { // The drain pipe: ribs all the way, earth in it
        const x = -450, z = 200, d = 240, n = 22, put = place(x, 0, z), clay = mottled(0xa9502f, { spread: 0.14, size: 60, damp: 0.35 }), pipe = [];
        pipe[0] = grid(24, n * 4, (u, v) => { const a = u * Math.PI, w = Math.sin(v * n * TAU), q = 72 + 3.4 * Math.max(-0.6, Math.min(0.6, w)) / 0.6; return [Math.cos(a) * q, Math.sin(a) * q * 1.73, (0.5 - v) * d]; }); pipe[1] = grid(20, n * 2, (u, v) => { const a = (1 - u) * Math.PI, q = 60 + 2 * Math.sin(v * n * TAU); return [Math.cos(a) * q, Math.sin(a) * q * 1.86, (0.5 - v) * d]; });
        put(pipe[0], clay, PLAIN); put(pipe[1], mottled(0x7f3a24, { size: 50 }), PLAIN); for (const s of [-1, 1]) put(grid(36, 1, (u, v) => { const a = (s > 0 ? 1 - u : u) * Math.PI, q = mix(59, 75.4, v); return [Math.cos(a) * q, Math.sin(a) * mix(110.6, 129, v), s * d / 2]; }), 0xb8603c, MATT);
        for (const s of [-1, 1]) put(grid(30, 4, (u, v) => { const q = (0.5 - u) * d * s, k = (1 - v) ** 2 * (1 - (2 * u - 1) ** 6); return [s * (71 + v * 34 * (1 - (2 * u - 1) ** 8)), 0.2 + k * (13 + 13 * noise(q / 30 + 50, s * 4 + 20)), q]; }), mottled(SAND, { damp: 0.1 }), 'sand');
    }
}
/** Flat things in the sand, where nothing drives that is stopped by them: moulds, sticks, leaves, a small rake. */
function litter(place) {
    const r = stream(29), free = (x, z) => (Math.abs(x) > 335 || z < -250 || z > 500) && Math.hypot(x + 450, z - 200) > 130 && Math.hypot(x - 430, z + 330) > 105 && Math.hypot(x - 420, z - 380) > 150;
    const mould = (x, z, ry, geo, c) => { const put = place(x, 0, z, { ry }); put(geo, c, PLASTIC, 0, 4.5, 0, flat); };
    mould(-545, -395, 0.4, starShape(30, 14, 9), RED); mould(300, -540, 1.1, starShape(24, 17, 9, 8), 0xd06a9a); mould(552, -520, 2, profile([[-34, 0], [-20, 13], [2, 17], [20, 9], [36, 17], [32, 0], [36, -17], [20, -9], [2, -17], [-20, -13]], 9, 2), 0x2f8fb8); mould(-560, 70, 0.2, profile([[0, -24], [22, -2], [24, 12], [12, 20], [0, 12], [-12, 20], [-24, 12], [-22, -2]], 9, 2), YELLOW);
    { const put = place(215, 0, -470, { ry: 0.55 }); put(tube([[-90, 6, 0], [0, 7, 0], [62, 9, 0]], 5, 10, 10), YELLOW, PLASTIC); put(cushion(14, 9, 74, 4), YELLOW, PLASTIC, 66, 7, 0); for (let i = -3; i <= 3; i++) put(tube([[68, 7, i * 11], [84, 5, i * 11], [88, 1, i * 11]], 2.3, 8, 6), YELLOW, PLASTIC); } // the rake
    for (let i = 0; i < 90; i++) { const x = r(-585, 585), z = r(-575, 575), q = r(2.4, 7.4); if (!free(x, z)) continue; place(x, 0, z, { ry: r(0, 6) })(patted(ball(q, 8), q * 0.22, 6), [0x8b8780, 0xa59d90, 0x6f6a66, 0x9c8272][i % 4], CONCRETE, 0, q * 0.25, 0, { sy: 0.6, sx: r(0.9, 1.4) }); }
    for (let i = 0; i < 34; i++) { const x = r(-585, 585), z = r(-575, 575), kind = i % 3; if (!free(x, z)) continue; const put = place(x, 0, z, { ry: r(0, 6) }); // a leaf, a twig, a stick from an ice cream
        if (kind === 0) put(grid(6, 4, (u, v) => { const l = (u - 0.5) * 34, w = 9 * Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.8; return [l, 2 + 5 * (2 * u - 1) ** 2 + 3 * (2 * v - 1) ** 2, (0.5 - v) * -2 * w]; }), [0x9a8a3a, 0xa8642c, 0x6f8a38][i % 5 % 3], 'leaf'); else if (kind === 1) { put(tube([[-26, 2, 0], [-4, 3, 4], [24, 2, -2]], 1.5, 8, 6), 0x5a4230, 'wood'); put(tube([[-2, 3, 4], [8, 5, 14], [14, 3, 22]], 1, 6, 5), 0x5a4230, 'wood'); } else put(cushion(46, 1.8, 8, 0.9), 0xb09060, 'wood', 0, 1.4, 0, { rz: 0.03 }); }
}
/** The tins the soldiers live in: printed, with a rolled edge, the lid leaning on them. */
function tins(place, siege) {
    for (const [x, z, ry] of siege.tins) {
        const put = place(x, 0, z, { ry }), uv = (g, x0, y0, x1, y1) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, mix(x0, x1, a.getX(i)), mix(1 - y1, 1 - y0, a.getY(i))); return g; }, print = (w, h, ...cell) => uv(new THREE.PlaneGeometry(w, h), ...cell);
        for (const s of [-1, 1]) put(cushion(5, 108, 130, 2.4), 0x234a86, TIN, s * 80, 55, 0); put(cushion(165, 5, 130, 2.4), 0x234a86, TIN, 0, 110, 0); put(cushion(165, 4, 130, 2), 0x8f979c, METAL, 0, 2.4, 0); put(cushion(162, 108, 5, 2.4), 0x234a86, TIN, 0, 55, -63); put(new THREE.PlaneGeometry(152, 102), 0x59616a, METAL, 0, 56, -59); for (const s of [-1, 1]) put(new THREE.PlaneGeometry(124, 102), 0x6d757c, METAL, s * 76.8, 56, 0, { ry: -s * UP }); put(new THREE.PlaneGeometry(152, 124), 0x4c5359, METAL, 0, 106.8, 0, { rx: UP });
        put(tube([[-80, 3, 65], [-80, 107, 65], [-77, 110, 65], [77, 110, 65], [80, 107, 65], [80, 3, 65]], 3, 60, 8), YELLOW, CHROME); for (const s of [-1, 1]) put(print(126, 102, 0, 0, 0.5, 0.5), 0xffffff, 'print', s * 82.7, 56, -1, { ry: s * UP }); put(print(158, 124, 0, 0.5, 0.5, 1), 0xffffff, 'print', 0, 112.7, -1, { rx: -UP }); put(print(154, 102, 0, 0, 0.5, 0.5), 0xffffff, 'print', 0, 56, -65.7, { ry: Math.PI });
        const lid = place(x + 142 * Math.cos(ry) + 20 * Math.sin(ry), 0, z - 142 * Math.sin(ry) + 20 * Math.cos(ry), { ry: ry + 0.12 }); lid(lathe([[0, 3], [60, 3], [63, 1], [64, -7], [62, -9], [61, -7], [60, 0], [0, 0]], 48), 0x234a86, TIN, 0, 62, 0, { rx: UP - 0.2 }); lid(ring(63, 1.8, 48), YELLOW, CHROME, 0, 62, 0, { rx: -0.2 }); lid(uv(new THREE.CircleGeometry(59, 48), 0.5, 0, 1, 1), 0xffffff, 'print', 0, 62.7, 3.6, { rx: -0.2 });
        for (const [dx, dz, a] of [[-46, 108, 0.3], [58, 96, 1.9]]) { put(patted(cyl(15, 15, 5, 26), 0.5, 5), 0xa9763c, CONCRETE, dx, 3, dz, { rx: 0.08, ry: a }); for (let i = 0; i < 6; i++) put(ball(1.7, 5), 0x5a3216, PLAIN, dx + Math.cos(i * 2.4) * 8, 5.8, dz + Math.sin(i * 2.4) * 8, { sy: 0.4 }); } // what was in them
    }
}
const tinPaint = () => plain(1024, 512, c => {
    const wheat = (x, y, a, s = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.strokeStyle = c.fillStyle = '#d8a63a'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 70); c.lineTo(0, -40); c.stroke(); for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * 9, -46 + i * 15, 6, 12, e * 0.5, 0, TAU); c.fill(); } c.restore(); };
    const biscuit = (x, y, r) => { c.fillStyle = '#7a4a1e'; c.beginPath(); c.arc(x + 2, y + 3, r, 0, TAU); c.fill(); c.fillStyle = '#bd8540'; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = r * (0.95 + 0.05 * Math.cos(a * 18)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); c.strokeStyle = '#8f5a26'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.stroke(); c.fillStyle = '#7a4a1e'; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(x + (i ? Math.cos(i * TAU / 6) * r * 0.45 : 0), y + (i ? Math.sin(i * TAU / 6) * r * 0.45 : 0), 2.4, 0, TAU); c.fill(); } };
    const ground2 = (x, y, W, H) => { c.fillStyle = '#23508f'; c.fillRect(x, y, W, H); c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 2; for (let i = -H; i < W; i += 26) { c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i + H, y + H); c.moveTo(x + i + H, y); c.lineTo(x + i, y + H); c.stroke(); c.restore(); } };
    const words = (s, x, y, font, fill) => { c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(40,16,8,0.55)'; c.fillText(s, x + 2, y + 3); c.fillStyle = fill; c.fillText(s, x, y); };
    for (const y of [0, 256]) { ground2(0, y, 512, 256); c.strokeStyle = '#d8a63a'; c.lineWidth = 7; c.strokeRect(12, y + 12, 488, 232); c.lineWidth = 2; c.strokeRect(22, y + 22, 468, 212); c.fillStyle = '#e4d6b2'; c.beginPath(); c.ellipse(256, y + 118, 196, 74, 0, 0, TAU); c.fill(); c.strokeStyle = '#a8322a'; c.lineWidth = 5; c.stroke(); words('HERBATNIKI', 256, y + 104, 'bold 56px Georgia, serif', '#a8322a'); words('babuni Zosi', 256, y + 150, 'italic 30px Georgia, serif', '#3a2a1c'); wheat(52, y + 132, -0.2, 0.9); wheat(460, y + 132, 0.2, 0.9); for (let i = 0; i < 5; i++) biscuit(166 + i * 45, y + 214, 19); }
    ground2(512, 0, 512, 512); c.fillStyle = '#e4d6b2'; c.beginPath(); c.arc(768, 256, 176, 0, TAU); c.fill(); for (const [q, l] of [[196, 9], [180, 4]]) { c.strokeStyle = '#d8a63a'; c.lineWidth = l; c.beginPath(); c.arc(768, 256, q, 0, TAU); c.stroke(); } for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; biscuit(768 + Math.cos(a) * 224, 256 + Math.sin(a) * 224, 21); } words('HERBATNIKI', 768, 190, 'bold 48px Georgia, serif', '#a8322a'); words('od 1961', 768, 344, 'italic 34px Georgia, serif', '#3a2a1c'); for (const x of [700, 768, 836]) biscuit(x, 266, 30);
});

// --- The yard --------------------------------------------------------------------------------------------------------------------------
function fence(place) {
    const r = stream(43), run = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 52), put = place(x0, 0, z0, { ry: Math.atan2(-(z1 - z0), x1 - x0) }); for (let i = 0; i <= n; i++) put(profile([[-11, 0], [11, 0], [11, 118], [0, 136], [-11, 118]], 6), mottled([0xc6bda8, 0xbcb29c, 0xcfc7b4][Math.floor(r(0, 3))], { damp: 0.35, size: 60 }), 'wood', i / n * len, r(-3, 2), 0, { rz: r(-0.03, 0.03) }); for (const y of [36, 92]) for (let i = 0; i < 5; i++) put(block(len / 5 - 2, 11, 6), 0xb4a994, 'wood', (i + 0.5) * len / 5, y, -7); for (let i = 0; i <= 10; i++) put(block(15, 130, 15), 0xa79c88, 'wood', i / 10 * len, 62, -16); };
    run(-1500, 1250, 1500, 1250); run(-1400, 1250, -1400, -1400); run(1400, -1400, 1400, 1250);
}
/** Grandparents' house: plastered, tiled, with shutters and flowers under the windows. */
function cottage(place, x, z, s, ry, plaster, roof, shutter) {
    const put = place(x, 0, z, { ry, s }), W = 176, D = 116, H = 90; put(new THREE.BoxGeometry(W, H, D), mottled(plaster, { spread: 0.06, size: 300 }), CONCRETE, 0, H / 2, 0); put(new THREE.BoxGeometry(W + 3, 12, D + 3), 0x77716a, BRICKS, 0, 6, 0); put(profile([[-D / 2, 0], [D / 2, 0], [0, 66]], W - 2), plaster, CONCRETE, 0, H, 0, { ry: UP });
    const slope = Math.atan2(74, D / 2 + 14), l = Math.hypot(74, D / 2 + 14); for (const e of [-1, 1]) { put(new THREE.BoxGeometry(W + 26, 4, l), mottled(roof, { spread: 0.16, size: 160 }), BRICKS, 0, H + 31, e * (D / 4 + 6), { rx: e * slope }); put(tube([[-W / 2 - 13, H - 9, e * (D / 2 + 17)], [W / 2 + 13, H - 9, e * (D / 2 + 17)]], 2.6, 4, 8), 0x8b9296, METAL); } put(tube([[-W / 2 - 13, H + 70, 0], [W / 2 + 13, H + 70, 0]], 4, 4, 8), roof, MATT); put(tube([[W / 2 + 6, H - 9, D / 2 + 16], [W / 2 + 3, H - 22, D / 2 + 3], [W / 2 + 3, 4, D / 2 + 3]], 2.2, 14, 7), 0x8b9296, METAL);
    put(new THREE.BoxGeometry(18, 52, 18), 0x8f4a38, BRICKS, 42, H + 62, 16); put(new THREE.BoxGeometry(23, 4, 23), 0x8a8580, CONCRETE, 42, H + 89, 16); put(cyl(5, 5, 9, 10), 0x6a3a2c, MATT, 42, H + 95, 16);
    const pane = (px, py, face, big = 1) => { const q = place(x, 0, z, { ry, s }), o = face * (D / 2); const add = (g, c, f, dx, dy, dz) => q(g, c, f, px + dx, py + dy, o + face * dz); add(new THREE.BoxGeometry(30 * big, 34 * big, 2), 0xd8d2c4, PLAIN, 0, 0, 1); add(new THREE.BoxGeometry(24 * big, 28 * big, 2), 0x3a5262, GLASS, 0, 0, 1.6); for (const e of [-1, 1]) add(new THREE.BoxGeometry(7 * big, 27 * big, 1), 0xc8bfae, CLOTH, e * 8 * big, 0, 2.3); add(new THREE.BoxGeometry(2, 28 * big, 2), 0xd8d2c4, PLAIN, 0, 0, 2.6); add(new THREE.BoxGeometry(24 * big, 2, 2), 0xd8d2c4, PLAIN, 0, 4 * big, 2.6); if (big < 1) return; for (const e of [-1, 1]) { add(new THREE.BoxGeometry(13, 34, 2), shutter, PLAIN, e * 22.6, 0, 1.6); for (let k = -3; k <= 3; k++) add(new THREE.BoxGeometry(9.6, 1.4, 1), 0x2a2a26, PLAIN, e * 22.6, k * 4.2, 2.6); } add(new THREE.BoxGeometry(32, 7, 8), 0x7a4a2c, MATT, 0, -20, 5); for (let k = 0; k < 8; k++) add(ball(3.6, 5), [0xc8303a, 0xd86a8a, 0x4a7a34][k % 3], CLOTH, -14 + k * 4, -14 + (k % 2) * 2.4, 5.4); };
    for (const f of [-1, 1]) { pane(-54, 52, f); pane(54, 52, f); pane(0, H + 26, f, 0.001); } // (the gables look to the sides)
    put(new THREE.BoxGeometry(30, 58, 3), 0xd8d2c4, PLAIN, 0, 33, D / 2 + 1); put(new THREE.BoxGeometry(24, 54, 3), shutter, PLAIN, 0, 31, D / 2 + 2); put(new THREE.BoxGeometry(14, 16, 2), 0x3a5262, GLASS, 0, 45, D / 2 + 3.4); put(ball(1.8, 8), YELLOW, CHROME, 8, 30, D / 2 + 4.6); put(new THREE.BoxGeometry(40, 5, 18), 0x8a8580, CONCRETE, 0, 3, D / 2 + 10); for (const e of [-1, 1]) put(profile([[0, 0], [26, 0], [0, 12]], 40), roof, BRICKS, 0, 68, e > 0 ? D / 2 : -D / 2, { ry: e > 0 ? -UP : UP });
}
function barn(place, x, z, s, ry) {
    const put = place(x, 0, z, { ry, s }), W = 230, D = 150, H = 96, red = () => mottled(0x9c3a2c, { spread: 0.16, size: 240 }), trim = 0xcfc8b8; // boards, white trim, a hoist over the loft
    for (let i = 0; i < 24; i++) for (const f of [-1, 1]) put(new THREE.BoxGeometry(W / 24 - 0.5, H, 4), red(), 'wood', -W / 2 + (i + 0.5) * W / 24, H / 2, f * D / 2); for (const f of [-1, 1]) put(profile([[-D / 2, 0], [D / 2, 0], [D / 2, H], [D * 0.3, H + 44], [0, H + 64], [-D * 0.3, H + 44], [-D / 2, H]], 4), red(), 'wood', f * W / 2, 0, 0, { ry: UP });
    for (const e of [-1, 1]) { const low = Math.atan2(44, D * 0.2), top = Math.atan2(20, D * 0.3); put(new THREE.BoxGeometry(W + 22, 4, Math.hypot(44, D * 0.2) + 10), 0x54493f, BRICKS, 0, H + 21, e * (D * 0.4 + 2), { rx: e * low }); put(new THREE.BoxGeometry(W + 22, 4, Math.hypot(20, D * 0.3) + 4), 0x5e5247, BRICKS, 0, H + 55, e * D * 0.15, { rx: e * top }); for (const f of [-1, 1]) put(new THREE.BoxGeometry(6, H, 6), trim, 'wood', f * W / 2, H / 2, e * D / 2); }
    const f = D / 2 + 3; for (const e of [-1, 1]) { put(new THREE.BoxGeometry(38, 74, 3), 0x86302a, 'wood', e * 20, 38, f); for (const [w, h, dx, dy, rz] of [[38, 5, 0, 35, 0], [38, 5, 0, -34, 0], [5, 74, -17, 0, 0], [5, 74, 17, 0, 0], [5, 76, 0, 0, 0.46], [5, 76, 0, 0, -0.46]]) put(new THREE.BoxGeometry(w, h, 2), trim, 'wood', e * 20 + dx, 38 + dy, f + 2.4, { rz }); for (const q of [-1, 1]) { put(new THREE.BoxGeometry(26, 26, 3), trim, 'wood', e * 76, 56, q * f); put(new THREE.BoxGeometry(20, 20, 3), 0x33434c, GLASS, e * 76, 56, q * (f + 1)); put(new THREE.BoxGeometry(2, 20, 2), trim, PLAIN, e * 76, 56, q * (f + 3)); } }
    for (const e of [-1, 1]) { put(new THREE.BoxGeometry(4, 34, 34), 0x241c18, PLAIN, e * (W / 2 + 1), H + 14, 0); for (let i = 0; i < 6; i++) put(ball(7, 8), 0xb08f48, CLOTH, e * (W / 2 + 2), H + 1 + (i % 2) * 5, -13 + i * 5, { sx: 0.5 }); put(new THREE.BoxGeometry(30, 5, 5), 0x5a4230, 'wood', e * (W / 2 + 12), H + 42, 0); }
}
function bales(place) {
    const r = stream(47); for (const [x, z, a, y] of [[-2100, -900, 0.2, 0], [-1890, -560, 1.3, 0], [-1700, -180, 2.2, 0], [-2060, 160, 0.7, 0], [-1850, 420, 0, 0], [-1850, 575, 0, 0], [-1850, 498, 0, 150], [-2300, 700, 1.8, 0], [-1980, -1300, 2.8, 0]]) { const put = place(x, 88 + y, z, { ry: a }); put(cyl(90, 90, 150, 30), mottled(0xb0914a, { spread: 0.2, size: 24 }), CLOTH, 0, 0, 0, { rx: UP }); for (const e of [-1, 1]) for (const q of [26, 54, 80]) put(ring(q, 5, 16, TAU, 3), 0x94773a, CLOTH, 0, 0, e * 74); for (const q of [-40, 0, 40]) put(ring(90.6, 1.8, 20, TAU, 3), 0xc8c0a0, PLAIN, 0, 0, q); for (let i = 0; i < 26; i++) { const b = r(0, TAU); put(new THREE.BoxGeometry(2.4, 2.4, r(16, 44)), 0xc4a65c, PLAIN, Math.cos(b) * 91, Math.sin(b) * 91, r(-66, 66), { rx: r(-0.4, 0.4), ry: r(-0.4, 0.4) }); } }
}
/** Beyond where one flies: what a summer afternoon leaves in a yard. */
function clutter(place) {
    { // A tricycle, tipped over
        const put = place(-980, 0, -480, { ry: 0.7 }), wheel = (x, y, z, q, t) => { put(ring(q, 7, 36), DARK, RUBBER, x, y, z, t); put(ring(q - 7, 2.4, 30), STEEL, CHROME, x, y, z, t); for (let i = 0; i < 5; i++) put(cyl(1.6, 1.6, 2 * q - 14, 6), STEEL, CHROME, x, y, z, { ...t, rz: i / 5 * Math.PI }); };
        wheel(96, 52, 0, 52, { ry: 0.35 }); for (const s of [-1, 1]) wheel(-74, 33, s * 52, 33, {}); put(tube([[-74, 33, 0], [-40, 62, 0], [30, 78, 0], [70, 128, 0]], 7, 26, 12), RED, PLASTIC); put(tube([[96, 52, 12], [84, 104, 10], [66, 150, 0]], 5.4, 12, 10), RED, PLASTIC); put(tube([[-74, 33, -52], [-74, 33, 52]], 5, 4, 10), STEEL, METAL); put(cushion(58, 14, 46, 7, 3), DARK, RUBBER, -30, 96, 0); put(cyl(5, 5, 32, 10), STEEL, CHROME, -30, 78, 0); put(tube([[56, 150, -54], [70, 158, -26], [66, 152, 0], [70, 158, 26], [56, 150, 54]], 4.6, 26, 10), STEEL, CHROME); for (const s of [-1, 1]) { put(tube([[60, 152, s * 40], [54, 149, s * 60]], 7, 4, 10), YELLOW, PLASTIC); for (let i = 0; i < 5; i++) put(tube([[54, 149, s * 60], [48 - i * 3, 138, s * (66 + i * 2)], [46 - i * 5, 116, s * (66 + i * 4)]], 1, 6, 4), [RED, BLUE, YELLOW, WHITE, GREEN][i], PLASTIC); }
        const b = place(-1120, 58, -300, { rx: 0.4, rz: 0.3 }), seg = 6; for (let i = 0; i < seg; i++) b(new THREE.SphereGeometry(58, 8, 20, i / seg * TAU, TAU / seg), [RED, WHITE, BLUE, WHITE, YELLOW, WHITE][i], PLASTIC); b(cyl(9, 9, 3, 16), WHITE, PLASTIC, 0, 57.4, 0); // a beach ball
    }
    { // A deck chair under grandpa's straw hat, his paper, a glass of juice
        const put = place(1060, 0, 660, { ry: -2.2 }); for (const s of [-1, 1]) { put(tube([[-0, 0, 0], [0, 0, 0.01], [0, 0, 0.02]], 0.1, 2, 3), TIMBER, PLAIN); put(block(10, 300, 14), 0xa87a48, 'wood', s * 84, 126, -20, { rx: -0.62 }); put(block(10, 250, 14), 0x9c6e3e, 'wood', s * 72, 92, 6, { rx: 0.85 }); put(block(14, 8, 170), 0xb58652, 'wood', s * 92, 118, 10); }
        for (const [y, z] of [[246, -106], [18, 98], [44, 106]]) put(cyl(6, 6, 170, 12), 0x9c6e3e, 'wood', 0, y, z, { rz: UP }); for (let i = 0; i < 8; i++) put(grid(2, 14, (u, v) => { const k = v; return [(i + u) * 19 - 76, mix(242, 46, k) - 62 * Math.sin(k * Math.PI) ** 1.1, mix(-104, 104, k) - 16 * Math.sin(k * Math.PI)]; }), i % 2 ? WHITE : 0x3a78a8, CLOTH); for (let i = 0; i < 8; i++) put(grid(2, 14, (u, v) => { const k = 1 - v; return [(i + u) * 19 - 76, mix(242, 46, k) - 62 * Math.sin(k * Math.PI) ** 1.1 - 1.6, mix(-104, 104, k) - 16 * Math.sin(k * Math.PI)]; }), i % 2 ? WHITE : 0x3a78a8, CLOTH);
        const hat = place(1170, 0, 560, { ry: 1 }); hat(cushion(90, 60, 70, 4), 0x9c6e3e, 'wood', 0, 30, 0); hat(lathe([[64, 60], [40, 64], [34, 66], [31, 88], [22, 98], [0, 100]], 36), 0xb89a58, CLOTH); hat(ring(33.6, 3.4, 36), RED, CLOTH, 0, 69, 0, { rx: UP, sz: 2 }); const juice = place(1106, 0, 500); juice(cyl(13, 11, 40, 20), 0xc87a28, GLASS, 0, 20, 0); juice(tube([[0, 16, 0], [6, 46, 2], [16, 58, 4]], 1.8, 10, 7), WHITE, PLASTIC);
    }
    for (const [x, z, a, t] of [[905, -560, 0.3, 0], [950, -606, 0.9, 1]]) { const put = place(x, t * 25, z, { ry: a, rz: t * UP }), c = 0xd0a020; put(tube([[0, 8, 0], [0, 60, 0], [0, 122, 2]], 25, 14, 22), c, PLASTIC); put(ring(25, 3, 26), RED, PLASTIC, 0, 122, 2, flat); put(cyl(22, 22, 1, 22), 0x2a2018, PLAIN, 0, 122.6, 2); put(cushion(48, 34, 86, 17), c, PLASTIC, 0, 21, 20); put(cushion(52, 9, 92, 4), RED, RUBBER, 0, 4, 20); } // wellingtons
    { // The wheelbarrow the sand came in, and the stones to the tap
        const put = place(-1090, 0, 520, { ry: 2.4 }); put(profile([[-96, 0], [62, 0], [104, 62], [-112, 62]], 108, 3), 0x3f7a52, MATT, 0, 62, 0); put(patted(lathe([[62, 0], [40, 18], [18, 30], [0, 34]], 28), 3, 16), mottled(SAND_TOP), 'sand', 0, 122, 0, { sx: 1.4 }); put(ring(36, 10, 30), DARK, RUBBER, 132, 46, 0); put(cyl(24, 24, 12, 20), RED, METAL, 132, 46, 0, flat); for (const s of [-1, 1]) { put(tube([[132, 46, s * 12], [60, 58, s * 40], [-96, 66, s * 50], [-210, 96, s * 50]], 5, 24, 10), 0x9c6e3e, 'wood'); put(tube([[-70, 62, s * 44], [-86, 0, s * 44]], 5, 4, 8), STEEL, METAL); }
        const r = stream(53); for (let i = 0; i < 8; i++) place(840 + i * 92, 0, 250 + Math.sin(i * 1.3) * 26)(patted(lathe([[r(32, 42), 0], [36, 5], [30, 7], [0, 7.4]], 14), 4, 22), mottled(0x85817a, { size: 22 }), CONCRETE, 0, -1, 0, { ry: r(0, 6) });
        const wet = place(690, 0, 262); wet(patted(new THREE.CircleGeometry(40, 28).rotateX(-UP), 0.1), WET, MATT, 0, 0.4, 0, { sx: 1.25 }); wet(new THREE.CircleGeometry(27, 26).rotateX(-UP), 0x5f7484, GLASS, 0, 0.9, 0, { sx: 1.3 }); // under the tap it is always wet
    }
}
function poles(place) {
    const at = [[-1500, 2500], [600, 1700], [2500, 900]]; for (const [x, z] of at) { const put = place(x, 0, z, { ry: 0.36 }); put(tube([[0, 0, 0], [3, 400, 0], [0, 900, 0]], 13, 12, 12), 0x6d5c4c, 'wood'); if (x !== 600) put(block(220, 14, 14), 0x6d5c4c, 'wood', 0, 850, 0); else put(block(180, 12, 12), 0x6d5c4c, 'wood', 0, 780, 0); for (const s of [-1, 1]) put(lathe([[0, 0], [7, 0], [9, 8], [6, 12], [9, 18], [0, 22]], 14), WHITE, PLASTIC, s * 84, x === 600 ? 786 : 857, 0); }
    for (const s of [-1, 1]) for (const [a, b] of [[at[0], at[1]], [at[1], at[2]]]) { const y = p => (p === at[1] ? 806 : 876); place(0, 0, 0)(tube([0, 0.25, 0.5, 0.75, 1].map(k => [mix(a[0], b[0], k) + s * 79, mix(y(a), y(b), k) - 150 * 4 * k * (1 - k), mix(a[1], b[1], k) - s * 30]), 2, 30, 5), 0x3a3a3c, RUBBER); }
    const r = stream(59), nest = place(600, 900, 1700); for (let i = 0; i < 90; i++) { const a = r(0, TAU), q = r(70, 124), y = r(0, 56); nest(cyl(2.6, 1.6, r(70, 130), 4), [0x5c4630, 0x6f573c, 0x4a3828][i % 3], PLAIN, Math.cos(a) * q * (0.7 + y / 180), y, Math.sin(a) * q * (0.7 + y / 180), { ry: -a + r(-0.5, 0.5), rx: UP + r(-0.22, 0.22) }); } nest(cyl(112, 74, 46, 20), 0x4e3c2a, CLOTH, 0, 24, 0);
}

// --- What grows, and what moves ----------------------------------------------------------------------------------------------------------
function trees(place, fine) {
    const r = stream(61), n = 16, leaf = (tone, cx, cy, cz, q) => { const c = new THREE.Color(tone), o = new THREE.Color(); return (x, y, z) => o.copy(c).multiplyScalar(0.66 + 0.5 * Math.min(1, Math.max(0, (y - cy) / q * 0.5 + 0.5)) + 0.12 * (noise(x / 60 + 90, z / 60 + 90) - 0.5)); };
    for (let i = 0; i < n; i++) {
        const a = i / n * TAU + 0.2, far = r(2300, 3000), x = Math.cos(a) * far, z = Math.sin(a) * far, s = r(3.1, 4.4), put = place(x, 0, z, { ry: r(0, 6) }), apple = i % 4 === 1, tone = apple ? 0x567a34 : [0x4a7230, 0x5b8038, 0x416a34][i % 3];
        put(tube([[0, -10, 0], [6 * s, 50 * s, 3 * s], [0, 110 * s, 0]], 8.4 * s, 8, 10), 0x6a5240, 'wood'); for (let k = 0; k < 4; k++) { const b = k * 1.6 + 0.4; put(tube([[3 * s, 62 * s, 0], [Math.cos(b) * 26 * s, 96 * s, Math.sin(b) * 26 * s], [Math.cos(b) * 44 * s, 124 * s, Math.sin(b) * 44 * s]], 3.4 * s, 6, 6), 0x6a5240, 'wood'); }
        for (let k = 0, m = fine ? 11 : 7; k < m; k++) { // clumps of leaves round the crown, one in the middle
            const b = k * 2.4, up = k / m, d = k ? (54 - 22 * up) * s : 0, cx = Math.cos(b) * d, cy = (k ? 96 + 66 * up : 128) * s, cz = Math.sin(b) * d, q = (k ? r(26, 38) : 48) * s, g = new THREE.IcosahedronGeometry(1, fine ? 2 : 1), p = g.attributes.position, nn = g.attributes.normal;
            for (let v = 0; v < p.count; v++) { const X = p.getX(v), Y = p.getY(v), Z = p.getZ(v), w = q * (1 + 0.42 * (noise(X * 2.3 + k * 3 + 20, Z * 2.3 + Y * 1.9 + i * 5 + 20) - 0.45)), N = new THREE.Vector3(X * q + cx * 0.7, Y * q + (cy - 118 * s) * 0.7 + 8 * s, Z * q + cz * 0.7).normalize(); p.setXYZ(v, X * w, Y * w * 0.82, Z * w); nn.setXYZ(v, N.x, N.y, N.z); }
            put(g, leaf(tone, 0, 128 * s, 0, 62 * s), 'leaf', cx, cy, cz); if (apple) for (let f = 0; f < 3; f++) { const e = r(0, TAU); put(ball(5 * s, 5), 0xb83226, PLASTIC, cx + Math.cos(e) * q * 0.86, cy - q * 0.36, cz + Math.sin(e) * q * 0.86); }
        }
    }
    for (let i = 0; i < 30; i++) { const x = -3000 + i * 205, z = -2100 - 160 * noise(i * 0.7 + 3, 5), q = r(120, 210), g = new THREE.IcosahedronGeometry(1, fine ? 2 : 1), p = g.attributes.position; g.attributes.normal.array.set(p.array); for (let v = 0; v < p.count; v++) { const w = q * (0.85 + 0.4 * noise(p.getX(v) * 2 + i + 30, p.getZ(v) * 2 + p.getY(v) * 2 + 30)); p.setXYZ(v, p.getX(v) * w, p.getY(v) * w, p.getZ(v) * w); } place(x, q * 0.42, z)(g, leaf([0x456b2e, 0x527538, 0x3d6330][i % 3], 0, q * 0.4, 0, q), 'leaf'); } // the hedge to the south, where there is no fence
}
const paintGeo = parts => { // small parts with a colour each, for instances: { geo, color }
    const list = parts.map(({ geo, color }) => ({ g: geo.index ? geo.toNonIndexed() : geo, c: new THREE.Color(color) })), n = list.reduce((k, { g }) => k + g.attributes.position.count, 0), out = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    for (const { g, c } of list) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < g.attributes.position.count; i++, o++) col.set([c.r, c.g, c.b], o * 3); }
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out;
};
const leafy = (more = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, ...more });
function many(geo, material, list, { shadow = false } = {}) {
    const m = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach(({ x, y = 0, z, ry = 0, s = 1, sy = s, color }, i) => { o.position.set(x, F + y, z); o.rotation.set(0, ry, 0); o.scale.set(s, sy, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (color !== undefined) m.setColorAt(i, c.set(color)); });
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.userData.noHit = true; return m;
}
function meadow(group, siege) {
    const r = stream(67), { trees: rich } = quality(), blade = (a, h, lean, w) => { const g = grid(1, 2, (u, v) => { const q = v * v * lean; return [Math.cos(a) * q + Math.sin(a) * (u - 0.5) * w * (1 - v), v * h, Math.sin(a) * q - Math.cos(a) * (u - 0.5) * w * (1 - v)]; }), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
    const tuft = paintGeo(Array.from({ length: 7 }, (_, i) => ({ geo: blade(i * 2.4, r(14, 30), r(5, 15), r(2.4, 3.8)), color: [0x5a7f34, 0x6b8c3c, 0x4c722c, 0x83954a][i % 4] }))), clear = (x, z) => siege.planks.some(p => Math.abs(x - p.x) < 95 && z * p.s > 600 && z * p.s < 1000) || Math.hypot(x - 690, z - 262) < 60;
    const spots = []; for (let i = 0, n = Math.round(1900 * rich); i < n; i++) { let x, z; if (i % 3) { const side = i % 4, along = r(-660, 660), out = 1 + r() ** 2 * 90; [x, z] = [[along, 641 + out], [along, -641 - out], [651 + out, along], [-651 - out, along]][side]; } else { x = r(-1400, 1400); z = r(-1300, 1240); if (Math.abs(x) < 660 && Math.abs(z) < 650) continue; } if (!clear(x, z)) spots.push({ x, y: -1, z, ry: r(0, TAU), s: r(0.7, 1.35), sy: r(0.6, 1.4) }); }
    const sway = m => windy(m, { by: [0, 1, 0, 0], k: 0.16, speed: 1.9 }); group.add(many(tuft, sway(leafy()), spots));
    const stem = { geo: tube([[0, 0, 0], [1.5, 10, 0], [0, 22, 0]], 0.8, 3, 3), color: 0x55803a }, head = (n, q, petal, heart, flatter) => paintGeo([stem, ...Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return { geo: new THREE.CircleGeometry(1, 6).rotateX(-UP).scale(q * 0.62, 1, q * 0.26).translate(q * 0.62, 0, 0).rotateZ(flatter).rotateY(a).translate(0, 22.4, 0), color: petal }; }), { geo: ball(q * 0.34, 6).scale(1, 0.6, 1).translate(0, 23, 0), color: heart }]);
    for (const [geo, n] of [[head(10, 7, 0xd0cdc4, 0xd0981c, 0.1), 150], [head(16, 5, 0xd6ac1c, 0xc8940e, 0.35), 110], [head(5, 8, 0xc03a2a, 0x201a1c, 0.5), 46]]) { const list = []; while (list.length < n * rich) { const x = r(-1350, 1350), z = r(-1250, 1230), patch = noise(x / 170 + n, z / 170 + n); if ((Math.abs(x) < 690 && Math.abs(z) < 680) || patch < 0.46 || clear(x, z)) continue; list.push({ x, y: -1, z, ry: r(0, TAU), s: r(0.8, 1.3) }); } group.add(many(geo, sway(leafy()), list)); }
}
function sunflowers(group) {
    const r = stream(71), petal = (a, tilt, q, c) => ({ geo: grid(2, 3, (u, v) => { const w = 0.055 * Math.sin(Math.PI * Math.min(1, 0.18 + v * 0.82)); return [(u - 0.5) * 2 * w * -1, 0.09 + v * q, 0.012 * Math.sin(v * 3) + (2 * u - 1) ** 2 * 0.008]; }).rotateX(tilt).rotateZ(a).rotateX(-0.25).translate(0, 1, 0.03), color: c }), parts = [{ geo: tube([[0, 0, 0], [0.02, 0.5, 0], [0, 0.94, -0.02], [0, 1, 0.01]], 0.013, 6, 5), color: 0x4f7a34 }];
    for (let i = 0; i < 17; i++) parts.push(petal(i / 17 * TAU, 0.16, 0.13, 0xd9a01c), petal((i + 0.5) / 17 * TAU, -0.05, 0.115, 0xc98a14)); parts.push({ geo: new THREE.SphereGeometry(0.1, 12, 6).scale(1, 1, 0.34).rotateX(-0.25).translate(0, 1, 0.034), color: 0x4a2c16 }, { geo: ring(0.072, 0.016, 12, TAU, 4).rotateX(-0.25).translate(0, 1, 0.058), color: 0x6e4420 }, { geo: new THREE.CircleGeometry(0.12, 16).rotateX(-0.25).translate(0, 1, 0.012), color: 0x4f7a34 });
    for (let i = 0; i < 5; i++) { const a = i * 2.4, y = 0.2 + i * 0.14; parts.push({ geo: grid(2, 4, (u, v) => { const w = 0.075 * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.9)); return [(u - 0.5) * 2 * w, 0.03 * Math.sin(v * 3) - v * v * 0.05 + Math.abs(u - 0.5) * 0.03, 0.01 + v * 0.23]; }).rotateY(a).translate(0, y, 0), color: i % 2 ? 0x4c7a30 : 0x5a8a3a }); }
    group.add(many(paintGeo(parts), windy(leafy({ roughness: 0.8 }), { by: [0, 1, 0, -0.1], k: 0.055, speed: 1.3 }), Array.from({ length: 26 }, (_, i) => { const x = -1240 + i * 100 + r(-24, 24), z = 1160 + r(-40, 40), s = r(190, 285); return { x, y: -1, z, ry: Math.atan2(-x, -z) + r(-0.5, 0.5), s }; }), { shadow: false }));
}
/** The washing, across the corner of the yard. */
function washing(group, place) {
    const x0 = -900, x1 = -240, z = 1010, top = 250; for (const x of [x0, x1]) { const put = place(x, 0, z); put(tube([[0, 0, 0], [2, 130, 0], [0, top + 14, 0]], 7, 8, 10), 0x7d6550, 'wood'); put(block(9, 9, 70), 0x7d6550, 'wood', 0, top, 0); } place(0, 0, 0)(tube([[x0, top, z], [(x0 + x1) / 2, top - 16, z], [x1, top, z]], 1.4, 20, 5), WHITE, PLAIN);
    const sheetOf = (x, w, h, color, cut = () => 1) => { const sag = u => -16 * (1 - (2 * ((x + w * u) - x0) / (x1 - x0) - 1) ** 2), g = grid(16, 12, (u, v) => { const k = cut(v); return [x + w * (0.5 + (u - 0.5) * k), sag(u) - 2 - v * h, 3 * Math.sin(u * 9) * v]; }), col = [], c = new THREE.Color(); for (let j = 0; j <= 12; j++) for (let i = 0; i <= 16; i++) { c.set(color(i, j)); col.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; };
    const cloths = [sheetOf(-870, 170, 150, () => 0xc9c6bc), sheetOf(-680, 96, 104, (i, j) => (j % 4 < 2 ? 0x3a78a8 : 0xc9c6bc)), sheetOf(-560, 110, 92, () => 0xb8463a, v => (v < 0.36 ? 1 : 0.6)), sheetOf(-420, 130, 140, (i, j) => ((i >> 1) + (j >> 1)) % 2 ? 0xc6a03a : 0xc9c0a0)], material = windy(leafy({ roughness: 0.95 }), { by: [0, -1, 0, -6], to: [0.1, 0.05, 1], wave: [0.02, 0.015, 0], k: 0.34, speed: 1.7 });
    for (const g of cloths) { const m = new THREE.Mesh(g, material); m.position.set(0, F + top, z); m.castShadow = true; m.userData.noHit = true; group.add(m); }
    const pegs = place(0, 0, 0); for (const x of [-862, -790, -708, -672, -592, -552, -458, -412, -298]) pegs(block(5, 15, 5), [0xb89a68, RED, BLUE][Math.abs(x) % 3], PLAIN, x, top - 16 * (1 - (2 * (x - x0) / (x1 - x0) - 1) ** 2), z);
}
const PINWHEELS = [[-668, 668, 0.7], [668, -668, -2.2]], BUTTERFLIES = [[-1000, 1120, 0xd8d0b8], [-500, 1130, 0xd88a28], [250, 1140, 0xd8c23a], [780, 1100, 0x5a94c8], [-760, -300, 0xd8d0b8], [860, 480, 0xd88a28], [860, -300, 0xd8c23a], [-840, 260, 0x5a94c8]], SPARROWS = [[-820, -640], [-860, -610], [-790, -590], [880, -120], [930, -150]];
let moving = null; // what stepYard turns
function movers(group, place) {
    const flags = many(paintGeo([{ geo: grid(12, 5, (u, v) => [u * 40, (v - 0.5) * 24 * (1 - u * 0.86), 0]), color: 0xffffff }]), windy(leafy({ roughness: 0.8 }), { by: [1, 0, 0, 0], to: [0, 0.12, 1], wave: [0.16, 0, 0], k: 0.22, speed: -7 }), [[-190, -30, 190], [190, -30, 190], [-190, 350, 190], [190, 350, 190], [95, 200, 250]].map(([x, z, h], i) => ({ x: x + 1, y: h + 62, z, ry: 0.35, color: [RED, BLUE, YELLOW, GREEN, WHITE][i] })), { shadow: true }); group.add(flags); // paper flags on the towers
    const vane = i => { const c = [RED, YELLOW, BLUE, GREEN][i]; return [{ geo: grid(4, 6, (u, v) => { const a = v * 0.95, q = 36 * u * (1 - 0.22 * v); return [Math.sin(a) * q, Math.cos(a) * q, 9 * Math.sin(v * Math.PI * 0.55) * u]; }).rotateZ(i * UP), color: c }]; }, mill = paintGeo([...[0, 1, 2, 3].flatMap(vane), { geo: ball(4, 12).translate(0, 0, 8), color: 0xd8d2c4 }]), material = leafy({ roughness: 0.35 });
    const mills = PINWHEELS.map(([x, z, ry]) => { place(x, 0, z)(tube([[0, 0, 0], [0, 80, 0], [0, 158, 0]], 3, 4, 10), WHITE, PLASTIC); const hub = new THREE.Group(), m = new THREE.Mesh(mill, material); hub.position.set(x, F + 152, z); hub.rotation.y = ry; m.position.z = 6; m.castShadow = true; m.userData.noHit = true; hub.add(m); group.add(hub); return m; });
    const wing = paintGeo([{ geo: grid(4, 4, (u, v) => [u * (12 - 3 * v) , 0, (0.5 - v) * 15 * Math.sin(Math.PI * (0.2 + 0.7 * u))]), color: 0xffffff }, { geo: cushion(1.6, 1.6, 13, 0.8), color: 0x2a2420 }]), wings = many(wing, leafy(), BUTTERFLIES.flatMap(([x, z, color]) => [{ x, z, color }, { x, z, color }])); group.add(wings);
    const bird = paintGeo([{ geo: ball(9, 14).scale(0.85, 0.85, 1.35).rotateX(-0.35).translate(0, 13, 0), color: 0x7c5c3e }, { geo: ball(7.4, 12).scale(0.8, 0.8, 1).translate(0, 10.6, 3.4), color: 0xb0a490 }, { geo: ball(5.8, 12).translate(0, 22, 9), color: 0x6a4a30 }, { geo: ball(3.6, 10).translate(0, 20, 12), color: 0xa89a86 }, { geo: new THREE.ConeGeometry(1.8, 5.6, 8).rotateX(UP).translate(0, 21.4, 16.4), color: 0x2e2822 }, { geo: cushion(5, 1.6, 15, 0.8).rotateX(0.35).translate(0, 16, -15), color: 0x4c3624 }, ...[-1, 1].flatMap(s => [{ geo: ball(6.4, 10).scale(0.34, 0.66, 1.5).rotateX(-0.3).translate(s * 7, 14, -2), color: 0x553c28 }, { geo: ball(1, 6).translate(s * 4.4, 23.4, 12), color: 0x100c0a }, { geo: cyl(0.6, 0.6, 8, 5).translate(s * 3, 3.6, 1), color: 0x8a6a4a }])]), birds = many(bird, leafy({ side: THREE.FrontSide }), SPARROWS.map(([x, z]) => ({ x, z }))); group.add(birds);
    // The stork: her body stays, the neck bends back when she claps
    const stands = new THREE.Group(), neck = new THREE.Group(), S = 1.15, stork = (parts, to) => { const m = new THREE.Mesh(paintGeo(parts), leafy({ side: THREE.FrontSide })); m.userData.noHit = true; to.add(m); }; stands.position.set(600, F + 936, 1700); stands.rotation.y = 2.7; stands.scale.setScalar(S);
    stork([{ geo: ball(44, 22).scale(0.8, 0.8, 1.5).rotateX(-0.25).translate(0, 128, 0), color: 0xd4d0c6 }, ...[-1, 1].flatMap(s => [{ geo: ball(40, 16).scale(0.26, 0.62, 1.4).rotateX(-0.3).translate(s * 32, 130, -12), color: 0xcac6bc }, { geo: ball(30, 14).scale(0.24, 0.44, 1.7).rotateX(-0.42).translate(s * 30, 116, -56), color: 0x1e1c1e }, { geo: tube([[s * 14, 96, 0], [s * 15, 46, -6], [s * 15, 0, 0]], 3.4, 10, 7), color: 0xb8402c }]), { geo: cushion(26, 6, 40, 3).rotateX(0.5).translate(0, 118, -74), color: 0xc8c4ba }], stands);
    neck.position.set(0, 148, 44); stork([{ geo: tube([[0, -16, -10], [0, 14, 12], [0, 46, 10], [0, 74, 16]], 10, 18, 12), color: 0xd4d0c6 }, { geo: ball(15, 16).scale(0.9, 0.9, 1.15).translate(0, 82, 20), color: 0xd4d0c6 }, { geo: new THREE.ConeGeometry(5.4, 74, 10).rotateX(UP + 0.12).translate(0, 77, 68), color: 0xc04428 }, ...[-1, 1].map(s => ({ geo: ball(2.6, 8).translate(s * 12, 86, 27), color: 0x14100e }))], neck); stands.add(neck); group.add(stands);
    moving = { mills, wings, birds, neck, o: new THREE.Object3D(), body: new THREE.Matrix4(), t: 0 };
}
export function stepYard(s) {
    if (!moving || reducedMotion()) return; const { mills, wings, birds, neck, o } = moving, t = moving.t += s; WIND.value = t;
    mills.forEach((m, i) => { m.rotation.z -= s * (3.2 + 2.4 * Math.sin(t * 0.37 + i * 2)); });
    BUTTERFLIES.forEach(([x, z], i) => { // from flower to flower, up and down as if on a string
        const a = t * (0.32 + 0.05 * (i % 3)) + i * 1.9, px = x + Math.sin(a) * 90 + Math.sin(a * 2.7) * 26, pz = z + Math.cos(a * 1.3) * 60, y = (i < 4 ? 215 : 62) + Math.sin(a * 3.1) * 26 + Math.sin(t * 5 + i) * 5, yaw = Math.atan2(Math.cos(a) * 90 + Math.cos(a * 2.7) * 70, -Math.sin(a * 1.3) * 78), flap = 0.25 + 1.05 * Math.abs(Math.sin(t * 9 + i * 1.7));
        for (const k of [0, 1]) { o.position.set(px, F + y, pz); o.rotation.set(0, yaw + k * Math.PI, flap, 'YXZ'); o.scale.set(1.25, 1.25, 1.25); o.updateMatrix(); wings.setMatrixAt(i * 2 + k, o.matrix); }
    });
    SPARROWS.forEach(([x, z], i) => { // three hops, then they look for crumbs
        const u = t * 0.8 + i * 1.37, n = Math.floor(u), k = u - n, home = m => [x + 34 * Math.sin(m * 2.1 + i * 3), z + 34 * Math.cos(m * 1.7 + i)], hop = Math.min(1, k * 3.2), [ax, az] = home(n), [bx, bz] = home(n + 1);
        o.position.set(mix(ax, bx, hop), F + 9 * Math.sin(hop * Math.PI), mix(az, bz, hop)); o.rotation.set(k > 0.45 ? 0.5 * Math.max(0, Math.sin((k - 0.45) * 23)) : 0, Math.atan2(bx - ax, bz - az), 0, 'YXZ'); o.scale.set(1, 1, 1); o.updateMatrix(); birds.setMatrixAt(i, o.matrix);
    });
    wings.instanceMatrix.needsUpdate = birds.instanceMatrix.needsUpdate = true;
    const clap = Math.max(0, Math.sin(t * 0.42)) ** 6; neck.rotation.set(-1.15 * clap + 0.05 * clap * Math.sin(t * 40), 0.5 * Math.sin(t * 0.31) * (1 - clap), 0);
}

export function buildYard({ solids }, { tap, breach, siege }) {
    const group = new THREE.Group(); group.name = 'toybox:sandbox';
    const post = tapPost(); post.position.set(...tap.at); post.rotation.y = tap.ry; post.receiveShadow = true; group.add(post); tap.wheel = tapWheel(); tap.wheel.position.set(...TAP.wheel); post.add(tap.wheel);
    keepDraws(OLD_DRAWS); // (the stages after this draw from the same stream: the raids and the hills come as they came)
    offSeed(() => {
        const { detail, name } = quality(), fine = name === 'high', sand = sandPaint(), of = (map, more = {}) => new THREE.MeshStandardMaterial({ map, vertexColors: true, metalness: 0, roughness: 0.95, side: THREE.DoubleSide, ...more, ...(fine && more.bumpScale && { bumpMap: map }) });
        const materials = { sand: of(sand, { bumpScale: 2 }), brick: of(brickPaint(), { bumpScale: 3.4 }), wood: of(woodPaint(), { bumpScale: 1.6, roughness: 0.78 }), leaf: windy(of(leafPaint(), { bumpScale: 0 }), { by: [0, 1, 0, -F], to: [1, 0.2, 0.6], wave: [0.004, 0.01, 0.005], k: 0.012, speed: 1.2 }), print: of(tinPaint(), { roughness: 0.42 }) };
        ground(group, sand, fine, detail);
        const farAway = m => { m.castShadow = false; return m; }; // (the sun's shadows go only as far as 230 round the plane)
        const near = workbench(), far = workbench(), wood = workbench(), falls = workbench();
        frame(near.place); mounds(near.place, solids); castle(near.place, solids, { siege }); gangways(near.place, siege.planks); toysLeft(near.place, solids); litter(near.place); tins(near.place, siege);
        fence(far.place); cottage(far.place, -900, 2000, 5, 2.9, 0xb9ae96, 0x96402f, 0x3f6a4a); cottage(far.place, 1500, 1900, 4.4, 3.6, 0x93a4ab, 0x6a4432, 0xb0a48c); barn(far.place, 2150, -300, 4.6, -1.5); bales(far.place); clutter(far.place); poles(far.place); washing(group, far.place); trees(wood.place, fine);
        movers(group, near.place); meadow(group, siege); sunflowers(group);
        group.add(...near.meshes(materials, { tile: 90, dirt: [F - 6, F + 12, 0x7d6540] }), ...far.meshes(materials, { tile: 300, foot: 30 }).map(farAway), ...wood.meshes(materials, { tile: 300, foot: 0 }).map(farAway));
        // The piece of wall that will fall, by itself, so that it can shake
        wall(falls.place, breach); breach.mesh = new THREE.Group(); breach.mesh.add(...falls.meshes(materials)); group.add(breach.mesh);
        const lie = (x, z, w, d = w) => ({ k: 'box', min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + 1, z + d / 2] });
        group.add(contactShadows([...solids, breach, ...siege.tins.map(([x, z]) => lie(x, z, 170, 130)), lie(-980, -480, 200, 110), lie(-1120, -300, 80), lie(1060, 660, 190), lie(1170, 560, 90), lie(905, -555, 60, 90), lie(-1090, 520, 200, 150)]));
        stepYard(0);
    });
    return { group, blades: null };
}
