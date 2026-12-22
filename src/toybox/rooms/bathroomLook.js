/**
 * The bathroom as it stands before anything is switched on: tiles, tub, basin, washing machine and all that is only
 * looked at. What moves or changes in the mission (water, foam, taps, shower, plug, the steam on the mirror) is in
 * bathroomModels.js; the solids and the measures both follow are in bathroom.js.
 *
 *   buildBathroom(map)   → (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   tubRing(a, off)      the point at angle `a` of the tub's rounded outline, `off` units outside (+) or inside (−) of it
 *
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, cloth, contactShadows, cushion, cyl, glows, groundShade, inside, mix, noise, put, sheet, solidPart, speckle, stream, surface, tube } from '../../world/roomKit.js';

const TAU = Math.PI * 2;
const WHITE = 0xe6e8e2, CHROME = 0xc4ccd4, BRASS = 0xd9ae5a, MINT = 0x8fd0c4, CORAL = 0xee7a62, SUN = 0xf5c24a, OAK = 0xb98a58, DARK = 0x30363f, GLASS = 0x9fd3e6;
export const TUB = Object.freeze({ x: 0, z: 355, w: 470, d: 245, rim: 240, wall: 40, bottom: 40 });

export function tubRing(a, off = 0) {
    const c = Math.cos(a), s = Math.sin(a), e = 2 / 5; // a superellipse: nearly the box the collision engine tests, with round corners
    return [TUB.x + Math.sign(c) * Math.abs(c) ** e * Math.max(0, TUB.w + off), TUB.z + Math.sign(s) * Math.abs(s) ** e * Math.max(0, TUB.d + off)];
}
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- The tub: enamel, white within, painted without, on four brass claws ---
const SKIN = [[-470, 40], [-300, 40], [-120, 41], [-74, 48], [-54, 70], [-45, 110], [-41, 190], [-39, 226], [-32, 236], [-18, 241], [-4, 238], [3, 229], [2, 218], [-8, 210], [-13, 190], [-17, 130], [-30, 76], [-62, 44], [-130, 30], [-300, 28]];
function tub(shiny) {
    const inner = new THREE.Color(0xe9ece8), outer = new THREE.Color(0x4fa3b5), low = new THREE.Color(0x2f7f95), c = new THREE.Color();
    shiny.push(cloth(96, SKIN.length - 1, (u, v) => { const [off, y] = SKIN[Math.round(v * (SKIN.length - 1))], [x, z] = tubRing(-u * TAU, off); return [x, y, z]; },
        (u, v) => { const k = Math.round(v * (SKIN.length - 1)); if (k < 13) c.copy(inner).multiplyScalar(k < 5 ? 0.86 + k * 0.03 : 1); else c.copy(outer).lerp(low, (k - 13) / 6); return c.toArray(); }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const at = inside(shiny, sx * 330, 0, TUB.z + sz * 168, { ry: Math.atan2(sx, sz) });
        at(ball(19, 14), BRASS, 0, 17, 10, { sy: 0.85 }); at(cushion(26, 40, 26, 9), BRASS, 0, 38, 0, { rx: 0.35 });
        for (const k of [-1, 0, 1]) at(cushion(8, 20, 12, 3), 0xc2954a, k * 11, 12, 24, { rx: 0.5 });
    }
    // The overflow, the drain's ring
    const at = inside(shiny, TUB.w - 44, 176, TUB.z, { ry: -Math.PI / 2 });
    at(cyl(20, 20, 5, 24), CHROME, 0, 0, 0, { rx: Math.PI / 2 }); at(cyl(5, 5, 7, 12), DARK, 0, 0, 0, { rx: Math.PI / 2 });
    shiny.push(put(new THREE.TorusGeometry(26, 4, 8, 28), CHROME, 250, 42, TUB.z, { rx: Math.PI / 2 }), put(cyl(24, 24, 1.6, 24), 0x15181d, 250, 41.2, TUB.z));
    for (let i = 0; i < 3; i++) shiny.push(put(block(44, 3, 5), CHROME, 250, 42.4, TUB.z, { ry: i * Math.PI / 3 }));
}

// --- The basin under its mirror, on the east wall ---
function basin(shiny, matt) {
    const x = 545, z = -150;
    shiny.push(put(lathe([[34, 0], [40, 6], [32, 24], [24, 90], [27, 170], [46, 214]], 24), WHITE, x + 20, 0, z));
    shiny.push(put(lathe([[0, 6], [40, 8], [76, 26], [88, 52], [96, 58], [104, 54], [104, 44], [92, 20], [60, -6], [34, -14], [0, -14]], 40), WHITE, x - 10, 214, z, { sx: 0.95, sz: 1.35 }));
    shiny.push(put(cushion(34, 16, 230, 6), WHITE, x + 58, 268, z), put(cyl(9, 9, 2, 18), CHROME, x - 10, 221, z));
    const tap = inside(shiny, x + 48, 276, z);
    tap(cyl(9, 12, 26, 18), CHROME, 0, 12, 0); tap(tube([[0, 20, 0], [-6, 52, 0], [-34, 62, 0], [-56, 48, 0], [-58, 36, 0]], 6, 20, 10), CHROME); tap(cyl(7.6, 7.6, 7, 14), 0xaab3bc, -58, 34, 0);
    for (const s of [-1, 1]) { tap(cyl(7, 9, 18, 14), CHROME, 0, 8, s * 42); for (let i = 0; i < 4; i++) tap(cushion(8, 7, 30, 3), i % 2 ? CHROME : 0xe7ecef, 0, 22, s * 42, { ry: i * Math.PI / 2 }); tap(cyl(5, 5, 9, 12), s < 0 ? 0xd9453a : 0x3b78c9, 0, 23, s * 42); }
    // A glass with two brushes, soap on its dish, the mirror's frame, two lamps
    const mug = inside(matt, x + 52, 276, z - 92); mug(cyl(13, 11, 30, 18), CORAL, 0, 15, 0); mug(cyl(11.6, 11.6, 1, 18), 0x8a3b30, 0, 30, 0);
    for (const [s, c] of [[-1, 0x3b78c9], [1, SUN]]) { mug(cushion(4, 66, 5, 2), c, s * 3, 44, s * 4, { rz: -s * 0.2 }); mug(block(5, 14, 8), WHITE, s * 10, 74, s * 4 + 4, { rz: -s * 0.2 }); }
    matt.push(put(cushion(26, 5, 40, 2), MINT, x + 50, 278, z + 92), put(cushion(19, 11, 31, 5, 1), 0xf7b6c4, x + 50, 286, z + 92));
    for (const [y, dz, h, d] of [[440, -103, 236, 14], [440, 103, 236, 14], [554, 0, 14, 220], [326, 0, 14, 220]]) matt.push(put(cushion(14, h, d, 5), OAK, 611, y, z + dz));
    for (const s of [-1, 1]) { matt.push(put(cyl(7, 7, 24, 12), BRASS, 606, 480, z + s * 140, { rz: Math.PI / 2 })); shiny.push(put(ball(20, 18), 0xfff3cf, 586, 494, z + s * 140), put(cyl(9, 12, 12, 14), BRASS, 588, 473, z + s * 140)); }
}
/** A plain looking-glass: the far wall and the window as smudges of light. */
function mirror(group) {
    const map = canvasTexture(256, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#cfe8ea'); g.addColorStop(0.5, '#a9d0d2'); g.addColorStop(1, '#7fb3ba');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(26, 40, 62, 82); ctx.fillStyle = 'rgba(110,160,170,0.8)'; ctx.fillRect(54, 40, 5, 82); ctx.fillRect(26, 78, 62, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; for (const [x, k] of [[120, 34], [172, 14]]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + k, 0); ctx.lineTo(x + k - 90, h); ctx.lineTo(x - 90, h); ctx.fill(); }
    });
    group.add(sheet(200, 226, new THREE.MeshStandardMaterial({ map, roughness: 0.08, metalness: 0.2, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 }), 609, 440, -150, { rx: 0, ry: -Math.PI / 2 }));
}

// --- Along the west and the south wall ---
function toilet(shiny, matt) {
    const at = inside(shiny, -500, 0, -330, { ry: Math.PI / 2 });
    at(lathe([[44, 0], [48, 8], [36, 30], [34, 60], [58, 104], [72, 128], [74, 138], [60, 140], [50, 118], [20, 96], [0, 92]], 32), WHITE, 0, 0, 14, { sz: 1.25 });
    at(new THREE.TorusGeometry(58, 9, 8, 36), OAK, 0, 143, 14, { rx: Math.PI / 2, sy: 1.25, sz: 0.7 });
    at(cushion(136, 12, 158, 8), OAK, 0, 214, -60, { rx: -Math.PI / 2 + 0.12 });
    at(cushion(150, 116, 62, 12), WHITE, 0, 196, -88); at(cushion(160, 14, 72, 6), WHITE, 0, 258, -88); at(cyl(13, 13, 5, 20), CHROME, 0, 267, -88); at(cyl(4, 4, 6, 12), 0x9da7b1, 4, 268, -88);
    // Paper on its holder, the end hanging down; spare rolls on the floor
    const roll = (x, y, z, t) => matt.push(put(cyl(24, 24, 44, 24), 0xfbfaf5, x, y, z, t), put(cyl(9, 9, 45, 14), 0xb99a72, x, y, z, t));
    roll(-592, 190, -200, { rx: Math.PI / 2 }); matt.push(put(block(2, 60, 43), 0xfbfaf5, -568, 160, -200), put(tube([[-618, 214, -170], [-592, 214, -170], [-592, 190, -170], [-592, 190, -226]], 3), CHROME, 0, 0, 0));
    roll(-560, 22, -150); roll(-520, 22, -128); roll(-541, 66, -140);
}
/** The washing machine, its door open: a drum to look into (and to fly into, for a toy). */
function washer(shiny, matt) {
    const x = 250, z = -520, face = z + 92;
    shiny.push(put(cushion(200, 30, 180, 6), WHITE, x, 232, z), put(cushion(200, 34, 180, 6), WHITE, x, 18, z), put(block(24, 200, 180), WHITE, x - 88, 130, z), put(block(24, 200, 180), WHITE, x + 88, 130, z), put(block(200, 200, 14), WHITE, x, 130, z - 82));
    // The front round its porthole: a plate with a hole
    const plate = new THREE.Shape([[-100, -100], [100, -100], [100, 100], [-100, 100]].map(p => new THREE.Vector2(...p))), hole = new THREE.Path(); hole.absarc(0, 0, 68, 0, TAU, true); plate.holes.push(hole);
    shiny.push(put(new THREE.ExtrudeGeometry(plate, { depth: 10, bevelEnabled: false, curveSegments: 28 }), 0xf1f3f1, x, 122, face - 12), put(new THREE.TorusGeometry(70, 7, 10, 40), CHROME, x, 122, face));
    const drum = lathe([[0, -150], [66, -150], [72, -140], [72, 0]], 28); drum.scale(-1, 1, 1);
    shiny.push(put(drum, 0x8d98a3, x, 122, face - 12, { rx: Math.PI / 2 }));
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4; shiny.push(put(cushion(14, 14, 120, 5), 0xaeb8c1, x + Math.cos(a) * 64, 122 + Math.sin(a) * 64, face - 84, { rz: a })); }
    // Door on its hinge, the panel: a dial, a drawer, lights
    const door = inside(shiny, x - 74, 122, face + 6, { ry: -1.9 });
    door(new THREE.TorusGeometry(58, 11, 10, 36), WHITE, 72, 0, 0); door(lathe([[0, 22], [26, 19], [46, 6], [50, 0]], 28), GLASS, 72, 0, 0, { rx: -Math.PI / 2 }); door(cushion(8, 26, 8, 3), CHROME, 132, 0, 8);
    matt.push(put(cyl(17, 19, 10, 24), DARK, x + 14, 230, face + 1, { rx: Math.PI / 2 }), put(block(3, 14, 3), WHITE, x + 14, 236, face + 7), put(cushion(62, 20, 4, 2), 0xdfe4e6, x - 60, 230, face), put(cushion(50, 18, 3, 2), 0x173b2f, x + 66, 230, face));
    for (let i = 0; i < 4; i++) matt.push(put(ball(2.4, 8), [0x5fe07a, SUN, SUN, 0xd9453a][i], x + 50 + i * 11, 230, face + 3));
    // On top: powder, a bottle, a folded pile
    matt.push(put(cushion(56, 74, 30, 3), 0x3b78c9, x + 58, 284, z - 20), put(cyl(22, 22, 2, 24), SUN, x + 58, 290, z - 4, { rx: Math.PI / 2 }), put(cushion(56, 12, 30, 3), WHITE, x + 58, 262, z - 20));
    [CORAL, WHITE, MINT, SUN].forEach((c, i) => matt.push(put(cushion(86 - i * 3, 13, 66 - i * 2, 6, 1.5), c, x - 44, 254 + i * 13, z + 4, { ry: 0.05 * (i % 2 ? 1 : -1) })));
}
function basket(matt) {
    const x = -90, z = -540;
    for (let j = 0; j < 9; j++) for (let i = 0; i < 24; i++) { const a = (i + (j % 2) / 2) / 24 * TAU, r = mix(52, 62, j / 8); matt.push(put(cushion(17, 13, 6, 2.5), (i + j) % 2 ? 0xc99a5e : 0xb5844a, x + Math.sin(a) * r, 9 + j * 14, z + Math.cos(a) * r, { ry: a })); }
    matt.push(put(new THREE.TorusGeometry(64, 6, 8, 30), 0xd9ad72, x, 134, z, { rx: Math.PI / 2 }), put(cyl(56, 50, 118, 20), 0x5f4426, x, 62, z));
    [[0, 0, CORAL], [20, 14, 0x3b78c9], [-22, 8, WHITE], [4, -24, SUN]].forEach(([dx, dz, c], i) => matt.push(put(cushion(58, 26, 48, 11, 5), c, x + dx, 134 + i * 6, z + dz, { ry: i * 1.1, rz: 0.2 * (i - 1.5) })));
    // A sock that did not make it
    matt.push(put(tube([[0, 7, 0], [26, 7, 10], [44, 7, 2], [54, 7, -16]], 8, 14, 8), CORAL, x + 86, 0, z + 44), put(tube([[0, 7, 0], [8, 7, 3]], 9, 4, 8), WHITE, x + 82, 0, z + 42));
}
/** The towel ladder: five rungs, two towels over them, folded where they hang. */
function towels(shiny, fabric) {
    const x = -606, z = 0;
    for (const s of [-1, 1]) shiny.push(put(cyl(6, 6, 380, 12), WHITE, x + 2, 330, z + s * 70));
    for (let i = 0; i < 11; i++) shiny.push(put(cyl(4.5, 4.5, 140, 10), WHITE, x + 4, 160 + i * 34, z, { rx: Math.PI / 2 }));
    const hang = (y, len, dz, w, color, band) => {
        const c = new THREE.Color(color), b = new THREE.Color(band), k = new THREE.Color();
        fabric.push(cloth(20, 26, (u, v) => { // over the rung and down on both sides
            const s = (v - 0.5) * 2, out = s < 0 ? -1 : 1, drop = Math.max(0, Math.abs(s) - 0.08) * len, fold = Math.sin(u * 17 + noise(u * 5, y) * 5) * 3.4 * Math.min(1, Math.abs(s) * 1.6);
            return [x + 6 + (out > 0 ? 11 : 1) * Math.min(1, Math.abs(s) / 0.08) + (out > 0 ? fold + 4 : fold * 0.3), y + 8 - drop, z + dz + (u - 0.5) * w * (1 - 0.05 * Math.abs(s))];
        }, (u, v) => { const s = Math.abs(v - 0.5) * 2; k.copy(s > 0.8 && s < 0.9 ? b : c).multiplyScalar(0.8 + 0.2 * Math.sin(u * 17 + noise(u * 5, y) * 5)); return k.toArray(); }));
    };
    hang(466, 190, -6, 104, CORAL, WHITE); hang(296, 120, 10, 88, 0xf4efe0, 0x3b78c9);
}
/** A stool with bottles, a shelf over the tub's end, the scales, a potted fern: things to fly round. */
function smallThings(shiny, matt) {
    const s = inside(matt, 470, 0, 60);
    s(cyl(50, 50, 12, 28), OAK, 0, 144, 0); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; s(cyl(6, 8, 144, 10), 0x9f7344, Math.cos(a) * 38, 70, Math.sin(a) * 38, { rz: Math.cos(a) * 0.09, rx: -Math.sin(a) * 0.09 }); } s(new THREE.TorusGeometry(40, 4, 6, 24), 0x9f7344, 0, 58, 0, { rx: Math.PI / 2 });
    bottle(shiny, 452, 150, 48, 17, 70, 0x57b8d6, WHITE, 0); bottle(shiny, 492, 150, 72, 13, 52, CORAL, SUN, 1); matt.push(put(cushion(34, 18, 24, 7), 0xf7d774, 470, 159, 88, { ry: 0.5 }));
    // The shelf on the north wall
    matt.push(put(cushion(210, 10, 60, 3), OAK, 420, 420, 588)); for (const dx of [-70, 70]) matt.push(put(profile([[0, 0], [44, 0], [0, -40]], 7, 1), BRASS, 420 + dx, 414, 618, { ry: Math.PI / 2 }));
    bottle(shiny, 350, 425, 590, 18, 88, 0x7cc77a, WHITE, 0); bottle(shiny, 398, 425, 586, 21, 62, 0xb28ad6, 0x5b3f86, 1); bottle(shiny, 442, 425, 592, 15, 98, SUN, CORAL, 0);
    matt.push(put(cushion(48, 34, 30, 9, 3), 0xf2c14e, 494, 442, 588)); for (let i = 0; i < 16; i++) matt.push(put(ball(2 + (i % 3), 6), 0xc7962c, 474 + (i * 13) % 40, 430 + (i * 7) % 26, 572.6));
    // Scales, slippers
    shiny.push(put(cushion(112, 14, 100, 6), 0xe6eaea, -330, 9, -480), put(cushion(96, 3, 84, 3), MINT, -330, 17, -480), put(cyl(19, 19, 3, 24), WHITE, -330, 19, -512), put(block(2, 1.4, 14), 0xd9453a, -330, 21.4, -508, { ry: 0.5 }));
    for (const k of [-1, 1]) { const at = inside(matt, 60 + k * 27, 0, -150 + k * 9, { ry: 0.3 + k * 0.12 }); at(cushion(34, 8, 84, 7), 0x3b78c9, 0, 5, 0); at(ball(20, 14), 0x6fa3e0, 0, 12, 18, { sy: 0.8, sz: 1.25 }); at(ball(6, 10), WHITE, 0, 28, 24); }
    // The fern on the window sill side, in its pot on the floor
    const x = -545, z = 60 - 170; matt.push(put(lathe([[0, 0], [30, 0], [42, 62], [46, 64], [46, 74], [38, 74], [36, 66], [0, 64]], 24), CORAL, x, 0, z));
    for (let i = 0; i < 15; i++) {
        const a = i * 2.4, r = 40 + (i % 4) * 13, h = 60 + (i % 3) * 26, c = Math.cos(a), n = Math.sin(a), pts = [[0, 66, 0], [c * r * 0.4, 66 + h, n * r * 0.4], [c * r, 66 + h * 0.9, n * r], [c * r * 1.3, 66 + h * 0.4, n * r * 1.3]];
        const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
        matt.push(put(tube(pts, 1.4, 10, 4), 0x3f7d3f, x, 0, z));
        for (let k = 2; k < 11; k++) { const q = curve.getPoint(k / 11), w = 22 * (1 - k / 13); for (const side of [-1, 1]) matt.push(put(ball(1, 5), k % 2 ? 0x5aa95f : 0x4c9651, x + q.x - n * side * w * 0.5, q.y - 1, z + q.z + c * side * w * 0.5, { sx: 3.4, sy: 1, sz: w * 0.55, ry: -a, order: 'YXZ' })); }
    }
}
function bottle(shiny, x, y, z, r, h, color, cap, pump) {
    shiny.push(put(lathe([[0, 0], [r * 0.92, 0], [r, 4], [r, h * 0.7], [r * 0.8, h * 0.84], [r * 0.36, h * 0.92], [r * 0.36, h], [0, h]], 20), color, x, y, z), put(lathe([[r * 1.02, h * 0.18], [r * 1.03, h * 0.19], [r * 1.03, h * 0.58], [r * 1.02, h * 0.59]], 20), WHITE, x, y, z));
    if (pump) shiny.push(put(cyl(r * 0.42, r * 0.42, 6, 12), cap, x, y + h + 2, z), put(cyl(2, 2, 14, 8), WHITE, x, y + h + 10, z), put(cushion(r * 1.3, 5, 9, 2), cap, x - r * 0.3, y + h + 18, z));
    else shiny.push(put(cyl(r * 0.5, r * 0.55, 13, 16), cap, x, y + h + 5, z));
}

// --- Walls, floor, window ---
function shell(group, matt, arena) {
    const rnd = stream(61), W = 1240, D = 1240, H = 760;
    const floor = canvasTexture(1024, 1024, (ctx, w, h) => {
        const n = 8, t = w / n;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { ctx.fillStyle = (i + j) % 2 ? `hsl(190, 20%, ${rnd(76, 80)}%)` : `hsl(187, 34%, ${rnd(48, 52)}%)`; ctx.fillRect(i * t, j * t, t, t); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(i * t + 4, j * t + 4, t - 8, t - 8); }
        speckle(ctx, w, h, rnd, 2600, ['rgba(255,255,255,0.18)', 'rgba(20,60,70,0.08)'], 0.8, 2.6);
        ctx.fillStyle = '#c9d0cd'; for (let i = 0; i <= n; i++) { ctx.fillRect(i * t - 2, 0, 4, h); ctx.fillRect(0, i * t - 2, w, 4); }
    }, [1.5, 1.5]);
    group.add(sheet(W, D, surface(floor, 0.28), 0, 0, 0));
    // Tiles to two metres' toy height, a border of waves, plaster above
    const wall = canvasTexture(1024, 1024, (ctx, w, h) => {
        const px = h / H, tile = 62 * px, top = h - 440 * px, tw = w / 10;
        ctx.fillStyle = '#d3ddd6'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#f4ebd4'; ctx.fillRect(0, 0, w, top); speckle(ctx, w, top, rnd, 1600, ['rgba(255,255,255,0.35)', 'rgba(150,120,70,0.06)'], 1, 4);
        for (let j = 0; top + j * tile < h; j++) for (let i = -1; i < 11; i++) {
            const x = (i + (j % 2) / 2) * tw, y = top + j * tile, g = ctx.createLinearGradient(x, y, x, y + tile), l = rnd(80, 85);
            g.addColorStop(0, `hsl(172, 32%, ${l + 6}%)`); g.addColorStop(0.2, `hsl(174, 30%, ${l}%)`); g.addColorStop(1, `hsl(178, 30%, ${l - 6}%)`);
            ctx.fillStyle = g; ctx.fillRect(x + 2, y + 2, tw - 4, tile - 4); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x + 7, y + 7, tw * 0.5, 4);
        }
        ctx.fillStyle = '#27506b'; ctx.fillRect(0, top - 34 * px, w, 34 * px);
        ctx.strokeStyle = '#bfe6ea'; ctx.lineWidth = 6; ctx.beginPath(); for (let x = 0; x <= w; x += 6) ctx.lineTo(x, top - 17 * px + Math.sin(x / w * TAU * 12) * 9); ctx.stroke();
    }, [1, 1]);
    const face = n => { const m = wall.clone(); m.repeat.set(n, 1); m.needsUpdate = true; return surface(m, 0.35); };
    group.add(sheet(W, H, face(2), 0, H / 2, -D / 2, { rx: 0 }), sheet(W, H, face(2), 0, H / 2, D / 2, { rx: 0, ry: Math.PI }), sheet(D, H, face(2), -W / 2, H / 2, 0, { rx: 0, ry: Math.PI / 2 }), sheet(D, H, face(2), W / 2, H / 2, 0, { rx: 0, ry: -Math.PI / 2 }));
    group.add(sheet(W, D, new THREE.MeshStandardMaterial({ color: 0xfff6e4, roughness: 1, emissive: 0x3a352b }), 0, H, 0, { rx: Math.PI / 2 }));
    // The window over the tub: frosted panes, a garden's green behind them
    const pane = canvasTexture(256, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fffbe9'); g.addColorStop(0.5, '#e6f4e4'); g.addColorStop(1, '#a7cf9a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) { ctx.fillStyle = `rgba(${i % 2 ? '96,150,86' : '255,255,240'},0.16)`; ctx.beginPath(); ctx.arc(rnd(0, w), rnd(h * 0.35, h), rnd(16, 44), 0, TAU); ctx.fill(); }
        speckle(ctx, w, h, rnd, 5000, ['rgba(255,255,255,0.3)', 'rgba(140,180,150,0.16)'], 0.5, 1.8);
    });
    group.add(sheet(260, 190, new THREE.MeshBasicMaterial({ map: pane }), -230, 590, D / 2 - 3, { rx: 0, ry: Math.PI }));
    for (const [x, y, w, h] of [[-366, 590, 16, 222], [-94, 590, 16, 222], [-230, 590, 10, 200], [-230, 692, 288, 16], [-230, 484, 310, 16], [-230, 600, 260, 8]]) matt.push(put(cushion(w, h, 16, 3), 0xfbf8ee, x, y, D / 2 - 7));
    group.add(glows([{ at: [-230, 590, D / 2 - 14], w: 620, h: 480, color: 0xfff0c4, k: 0.24, ry: Math.PI }, { at: [-160, 1.4, -60], w: 520, h: 640, color: 0xfff0c4, k: 0.2, rx: -Math.PI / 2 },
        ...[-290, -10].map(z => ({ at: [612, 494, z], w: 240, h: 240, color: 0xffdf9a, k: 0.4, ry: -Math.PI / 2 }))]));
    // Ceiling lamp, skirting, the door in the south wall
    matt.push(put(cyl(66, 58, 14, 32), BRASS, 0, H - 7, -120), put(ball(56, 24), 0xfff7e2, 0, H - 16, -120, { sy: 0.5 }));
    for (const [x, z, w, d] of [[0, -D / 2 + 5, W, 10], [-W / 2 + 5, 0, 10, D], [W / 2 - 5, 0, 10, D]]) matt.push(put(block(w, 22, d), 0xfbf8ee, x, 11, z));
    const door = inside(matt, 470, 0, -D / 2 + 6); door(block(210, 560, 10), 0xfbf8ee, 0, 280, 0); for (const y of [150, 400]) door(cushion(140, y > 200 ? 220 : 170, 6, 3), 0xefe8d6, 0, y, 6); door(cyl(8, 8, 20, 14), BRASS, -84, 270, 12, { rx: Math.PI / 2 }); door(ball(13, 16), BRASS, -84, 270, 26);
    door(cushion(50, 60, 8, 4), CORAL, 0, 440, 12, { rz: 0 });
    // The mat before the tub: a loop pile with a fish on it
    const mat = canvasTexture(512, 320, (ctx, w, h) => {
        ctx.fillStyle = '#f3e7cf'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#ee7a62'; ctx.fillRect(16, 16, w - 32, h - 32); ctx.fillStyle = '#f3e7cf'; ctx.fillRect(32, 32, w - 64, h - 64);
        ctx.fillStyle = '#3f9db2'; ctx.beginPath(); ctx.ellipse(w * 0.47, h / 2, 104, 62, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(w * 0.63, h / 2); ctx.lineTo(w * 0.8, h * 0.28); ctx.lineTo(w * 0.8, h * 0.72); ctx.fill();
        ctx.strokeStyle = '#f3e7cf'; ctx.lineWidth = 7; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(w * (0.42 + i * 0.08), h / 2, 30, -1, 1); ctx.stroke(); } ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w * 0.34, h * 0.43, 12, 0, TAU); ctx.fill(); ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(w * 0.335, h * 0.43, 6, 0, TAU); ctx.fill();
        speckle(ctx, w, h, rnd, 9000, ['rgba(255,255,255,0.14)', 'rgba(60,30,20,0.12)'], 0.8, 2.2);
    });
    group.add(sheet(330, 206, surface(mat, 1), -90, 3, -20)); matt.push(put(cushion(334, 5, 210, 2.5), 0xf3e7cf, -90, 0.2, -20));
    group.add(contactShadows(arena.solids.filter(s => !s.noShade)));
}

export const buildBathroom = map => arena => {
    const group = new THREE.Group(), shiny = [], matt = arena.solids.filter(s => !s.hidden).map(solidPart), fabric = [];
    group.name = 'toybox:bathroom';
    shell(group, matt, arena); tub(shiny); basin(shiny, matt); mirror(group); toilet(shiny, matt); washer(shiny, matt); basket(matt); towels(shiny, fabric); smallThings(shiny, matt);
    for (const [parts, look] of [[shiny, { roughness: 0.16, metalness: 0.08, side: THREE.DoubleSide }], [matt, { roughness: 0.62, metalness: 0 }], [fabric, { roughness: 1, metalness: 0, side: THREE.DoubleSide }]]) {
        const mesh = new THREE.Mesh(groundShade(bake(parts), 50, 0.74), kitMaterial({ flatShading: false, ...look }));
        mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
    map.dress?.(group); // the pieces the mission moves (bathroomModels.js)
    return { group, blades: null };
};
