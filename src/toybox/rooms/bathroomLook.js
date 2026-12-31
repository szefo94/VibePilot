/**
 * The bathroom as it stands before anything is switched on: tub, basin, washing machine and all that is only looked at. What
 * moves or changes in the mission (water, foam, taps, shower, plug, the steam on the mirror) is in bathroomModels.js; the solids and
 * the measures both follow are in bathroomMap.js. Walls, floor and window are in bathroomShell.js, everything painted in bathroomPaint.js,
 * the reflections in bathroomShine.js. Nothing here can be hit or stops a shot.
 *
 *   buildBathroom         (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   stirBathroom(s)      `s` seconds for what stirs by itself: curtain, dust in the sun, the ivy
 *   tubRing(a, off)      the point at angle `a` of the tub's rounded outline, `off` units outside (+) or inside (−) of it
 *
 * Every part goes on the list of what it is made of (`on`), and every list is drawn in one go. Every y is measured from the floor.
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { LAMP, PLAIN, PLASTIC, WOOD, look, newLookMaterial, smooth } from '../../core/skins.js';
import { ball, block, canvasTexture, cloth, contactShadows, cushion, cyl, groundShade, inside, mix, noise, put, sheet, stream, tube } from '../../world/roomKit.js';
import { BATHROOM } from './bathroomMap.js';
import { CELLS, SHEET, bathMat, labels } from './bathroomPaint.js';
import { CEILING_LAMP, LAMPS, buildShell } from './bathroomShell.js';
import { ROOM_GLSL, capture, roomUniforms, shiny } from './bathroomShine.js';

const F = groundLevel, TAU = Math.PI * 2;
const WHITE = 0xcfd1ca, CHROME = 0xc4ccd4, BRASS = 0xd9ae5a, MINT = 0x8fd0c4, CORAL = 0xee7a62, SUN = 0xf5c24a, OAK = 0xb98a58, DARK = 0x30363f, GLASS = 0x9fd3e6;
const METALS = new Set([CHROME, BRASS, 0xc2954a, 0xaab3bc, 0x9da7b1, 0x8d98a3, 0xaeb8c1]);
export const TUB = Object.freeze({ x: 0, z: 355, w: 470, d: 245, rim: 240, wall: 40, bottom: 40 });

export function tubRing(a, off = 0) {
    const c = Math.cos(a), s = Math.sin(a), e = 2 / 5; // a superellipse: nearly the box the collision engine tests, with round corners
    return [TUB.x + Math.sign(c) * Math.abs(c) ** e * Math.max(0, TUB.w + off), TUB.z + Math.sign(s) * Math.abs(s) ** e * Math.max(0, TUB.d + off)];
}
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- The tub: enamel, white within, painted without, on four brass claws ---
const SKIN = [[-470, 40], [-300, 40], [-120, 41], [-74, 48], [-54, 70], [-45, 110], [-41, 190], [-39, 226], [-32, 236], [-18, 241], [-4, 238], [3, 229], [2, 218], [-8, 210], [-13, 190], [-17, 130], [-30, 76], [-62, 44], [-130, 30], [-300, 28]];
function tub(shiny, tags) {
    const inner = new THREE.Color(0xc9ccc6), outer = new THREE.Color(0x4391a3), low = new THREE.Color(0x2a7084), c = new THREE.Color();
    shiny.push(cloth(96, SKIN.length - 1, (u, v) => { const [off, y] = SKIN[Math.round(v * (SKIN.length - 1))], [x, z] = tubRing(-u * TAU, off); return [x, y, z]; },
        (u, v) => { const k = Math.round(v * (SKIN.length - 1)); if (k < 13) c.copy(inner).multiplyScalar(k < 5 ? 0.86 + k * 0.03 : 1); else c.copy(outer).lerp(low, (k - 13) / 6); return c.toArray(); }));
    // A crest on its side, following the curve; a gilt line under the rim
    const crest = new THREE.PlaneGeometry(1, 1, 14, 6), q = crest.attributes.position; for (let i = 0; i < q.count; i++) { const v = q.getY(i) + 0.5, x = q.getX(i) * 190, off = mix(-24, -10, v), a = -Math.acos(Math.min(1, (Math.abs(x) / (TUB.w + off)) ** 2.5)); q.setXYZ(i, -x, 92 + v * 96, tubRing(a, off)[1] - 1.4); }
    crest.computeVertexNormals(); tags.push(tag('crest', crest, 0, 0, 0));
    shiny.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 72 }, (_, i) => { const [x, z] = tubRing(i / 72 * TAU, -6); return new THREE.Vector3(x, 0, z); }), true), 108, 2.6, 5, true), 0xecd59a, 0, 207, 0));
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
function basin({ enamel: shiny, plain: matt, wood, lamps, tags }) {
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
    for (const [y, dz, h, d] of [[440, -103, 236, 14], [440, 103, 236, 14], [554, 0, 14, 220], [326, 0, 14, 220]]) wood.push(put(cushion(14, h, d, 5), OAK, 611, y, z + dz));
    for (const s of [-1, 1]) { matt.push(put(cyl(7, 7, 24, 12), BRASS, 606, 480, z + s * 140, { rz: Math.PI / 2 })); shiny.push(put(cyl(9, 12, 12, 14), BRASS, 588, 473, z + s * 140), put(cyl(17, 17, 3, 24), BRASS, 612, 480, z + s * 140, { rz: Math.PI / 2 })); }
    for (const at of LAMPS) lamps.push(put(lathe([[11, 0], [20, 6], [25, 18], [23, 32], [14, 42], [0, 44]], 24), 0xffe9bd, at[0], at[1] - 14, at[2]));
    // Toothpaste, left where it was squeezed; a note on the glass
    matt.push(put(cushion(18, 7, 58, 3), WHITE, x + 24, 266, z + 78, { ry: 0.3 }), put(cyl(5, 6, 8, 12), 0xd2443a, x + 34, 267, z + 109, { rx: Math.PI / 2, ry: 0.3, order: 'YXZ' }));
    tags.push(tag('paste', new THREE.PlaneGeometry(52, 16).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 + 0.3), x + 24, 270, z + 78), tag('note', new THREE.PlaneGeometry(34, 34).rotateZ(0.08).rotateY(-Math.PI / 2), 607, 350, z + 76), tag('soap', new THREE.PlaneGeometry(26, 14).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), x + 50, 293.4, z + 92));
}
/** The looking-glass shows the room (bathroomShine.js); on the level "low" it is a painted one: the far wall and the window as smudges of light. */
function mirror(group) {
    let glass;
    if (quality().detail) glass = new THREE.ShaderMaterial({
        uniforms: roomUniforms(),
        vertexShader: 'varying vec3 vW; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */`varying vec3 vW; varying vec2 vUv; ${ROOM_GLSL}
            void main() {
                vec2 e = min(vUv, 1.0 - vUv) * vec2(200.0, 226.0); float edge = min(e.x, e.y), bevel = 1.0 - smoothstep(9.0, 10.0, edge);
                vec2 lean = bevel * (e.x < e.y ? vec2(vUv.x < 0.5 ? -1.0 : 1.0, 0.0) : vec2(0.0, vUv.y < 0.5 ? -1.0 : 1.0)); // the ground edge looks elsewhere
                vec3 n = normalize(vec3(-1.0, lean.y * 0.12, lean.x * 0.12)), c = roomAt(vW, reflect(normalize(vW - cameraPosition), n));
                c = mix(c, vec3(0.80, 0.93, 0.92), 0.07 + 0.10 * bevel) * mix(0.86, 1.0, smoothstep(0.0, 26.0, edge));
                gl_FragColor = vec4(c, 1.0);
            }` });
    else {
        const map = canvasTexture(256, 256, (ctx, w, h) => {
            const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#cfe8ea'); g.addColorStop(0.5, '#a9d0d2'); g.addColorStop(1, '#7fb3ba');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(26, 40, 62, 82); ctx.fillStyle = 'rgba(110,160,170,0.8)'; ctx.fillRect(54, 40, 5, 82); ctx.fillRect(26, 78, 62, 5);
        });
        glass = new THREE.MeshBasicMaterial({ map });
    }
    const mesh = sheet(200, 226, glass, 609, 440, -150, { rx: 0, ry: -Math.PI / 2 }); mesh.receiveShadow = false; group.add(mesh);
    return mesh;
}

// --- Along the west and the south wall ---
function toilet({ enamel: shiny, plain: matt, wood }) {
    const at = inside(shiny, -500, 0, -330, { ry: Math.PI / 2 });
    at(lathe([[44, 0], [48, 8], [36, 30], [34, 60], [58, 104], [72, 128], [74, 138], [60, 140], [50, 118], [20, 96], [0, 92]], 32), WHITE, 0, 0, 14, { sz: 1.25 });
    const oak = inside(wood, -500, 0, -330, { ry: Math.PI / 2 });
    oak(new THREE.TorusGeometry(58, 9, 8, 36), OAK, 0, 143, 14, { rx: Math.PI / 2, sy: 1.25, sz: 0.7 });
    oak(cushion(136, 12, 158, 8), OAK, 0, 214, -60, { rx: -Math.PI / 2 + 0.12 }); for (const s of [-1, 1]) at(cyl(6, 6, 22, 12), BRASS, s * 36, 146, -50, { rz: Math.PI / 2 });
    at(cushion(150, 116, 62, 12), WHITE, 0, 196, -88); at(cushion(160, 14, 72, 6), WHITE, 0, 258, -88); at(cyl(13, 13, 5, 20), CHROME, 0, 267, -88); at(cyl(4, 4, 6, 12), 0x9da7b1, 4, 268, -88);
    // Paper on its holder, the end hanging down; spare rolls on the floor
    const roll = (x, y, z, t) => matt.push(put(cyl(24, 24, 44, 24), 0xfbfaf5, x, y, z, t), put(cyl(9, 9, 45, 14), 0xb99a72, x, y, z, t));
    roll(-592, 190, -200, { rx: Math.PI / 2 }); matt.push(put(block(2, 60, 43), 0xfbfaf5, -568, 160, -200), put(tube([[-618, 214, -170], [-592, 214, -170], [-592, 190, -170], [-592, 190, -226]], 3), CHROME, 0, 0, 0));
    roll(-560, 22, -150); roll(-520, 22, -128); roll(-541, 66, -140);
}
/** The washing machine, its door open: a drum to look into (and to fly into, for a toy). */
function washer({ enamel: shiny, plain: matt, fabric, tags }) {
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
    matt.push(put(cyl(17, 19, 10, 24), DARK, x + 14, 230, face + 1, { rx: Math.PI / 2 }), put(block(3, 14, 3), WHITE, x + 14, 236, face + 7), put(cushion(62, 24, 4, 2), 0xdfe4e6, x - 60, 230, face), put(cushion(56, 26, 3, 2), 0x12262b, x + 62, 230, face), put(cushion(26, 26, 3, 2), 0xdfe4e6, x - 74, 36, face + 1), put(cyl(9, 9, 4, 18), 0xc6cdd0, x - 74, 36, face + 2, { rx: Math.PI / 2 }));
    for (let i = 0; i < 12; i++) matt.push(put(block(1.4, 4, 2), 0x5d6870, x + 14 + Math.sin(i / 12 * TAU) * 24, 230 + Math.cos(i / 12 * TAU) * 24 * 0.8, face - 1, { rz: -i / 12 * TAU }));
    tags.push(tag('panel', new THREE.PlaneGeometry(52, 22), x + 62, 230, face + 2.2), tag('drawer', new THREE.PlaneGeometry(58, 20), x - 60, 230, face + 2.6), tag('powder', new THREE.PlaneGeometry(52, 58), x + 58, 290, z - 4.4));
    shiny.push(put(new THREE.TorusGeometry(77, 2.6, 8, 44), 0x8fa0a8, x, 122, face + 1));
    // On top: powder, a bottle, a folded pile
    matt.push(put(cushion(56, 74, 30, 3), 0x3b78c9, x + 58, 284, z - 20), put(cushion(56, 12, 30, 3), WHITE, x + 58, 262, z - 20));
    [CORAL, WHITE, MINT, SUN].forEach((c, i) => fabric.push(put(cushion(86 - i * 3, 13, 66 - i * 2, 6, 1.5), c, x - 44, 254 + i * 13, z + 4, { ry: 0.05 * (i % 2 ? 1 : -1) }), put(cushion(9, 13.4, 66.6 - i * 2, 4, 1.5), i % 2 ? CORAL : WHITE, x - 22, 254 + i * 13, z + 4, { ry: 0.05 * (i % 2 ? 1 : -1) })));
}
function basket({ wood: matt, fabric }) {
    const x = -90, z = -540;
    for (let j = 0; j < 9; j++) for (let i = 0; i < 24; i++) { const a = (i + (j % 2) / 2) / 24 * TAU, r = mix(52, 62, j / 8); matt.push(put(cushion(17, 13, 6, 2.5), (i + j) % 2 ? 0xc99a5e : 0xb5844a, x + Math.sin(a) * r, 9 + j * 14, z + Math.cos(a) * r, { ry: a })); }
    matt.push(put(new THREE.TorusGeometry(64, 6, 8, 30), 0xd9ad72, x, 134, z, { rx: Math.PI / 2 }), put(cyl(56, 50, 118, 20), 0x5f4426, x, 62, z));
    [[0, 0, CORAL], [20, 14, 0x3b78c9], [-22, 8, WHITE], [4, -24, SUN]].forEach(([dx, dz, c], i) => fabric.push(put(cushion(58, 26, 48, 11, 5), c, x + dx, 134 + i * 6, z + dz, { ry: i * 1.1, rz: 0.2 * (i - 1.5) })));
    // A sock that did not make it
    fabric.push(put(tube([[0, 7, 0], [26, 7, 10], [44, 7, 2], [54, 7, -16]], 8, 14, 8), CORAL, x + 86, 0, z + 44), put(tube([[0, 7, 0], [8, 7, 3]], 9, 4, 8), WHITE, x + 82, 0, z + 42));
}
/** The towel ladder: five rungs, two towels over them, folded where they hang. */
function towels({ enamel: shiny, fabric }) {
    const x = -606, z = 0;
    for (const s of [-1, 1]) shiny.push(put(cyl(6, 6, 380, 12), WHITE, x + 2, 330, z + s * 70));
    for (let i = 0; i < 11; i++) shiny.push(put(cyl(4.5, 4.5, 140, 10), WHITE, x + 4, 160 + i * 34, z, { rx: Math.PI / 2 }));
    const hang = (y, len, dz, w, color, band) => { // over the rung and down on both sides, a band and a fringe at the ends
        const foldAt = u => Math.sin(u * 15 + noise(u * 5, y) * 5), geo = cloth(34, 30, (u, v) => {
            const s = (v - 0.5) * 2, out = s < 0 ? -1 : 1, drop = Math.max(0, Math.abs(s) - 0.08) * len * (out < 0 ? 0.86 : 1), fold = foldAt(u) * 4.6 * Math.min(1, Math.abs(s) * 1.6);
            return [x + 6 + (out > 0 ? 13 : 1) * Math.min(1, Math.abs(s) / 0.08) + (out > 0 ? fold + 4 : fold * 0.3), y + 8 - drop, z + dz + (u - 0.5) * w * (1 - 0.06 * Math.abs(s))];
        }, () => [1, 1, 1]).geo;
        const c = new THREE.Color(color), b = new THREE.Color(band), k = new THREE.Color(), low = F + y + 8 - len * 0.92;
        fabric.push({ geo, t: {}, color: smooth(([px, py, pz]) => { const h = (py - low) / len; return k.copy((h > 0.12 && h < 0.2) || (h > 0.23 && h < 0.26) ? b : c).multiplyScalar(0.84 + 0.16 * foldAt((pz - z - dz) / w + 0.5)); }) });
        for (let i = 0; i < 24; i++) { const u = (i + 0.5) / 24; fabric.push(put(cyl(0.9, 1.3, 9, 4), color, x + 23 + foldAt(u) * 4.6, y + 8 - len * 0.92 - 4, z + dz + (u - 0.5) * w * 0.94, { rx: noise(i, 2) * 0.4 - 0.2 })); }
    };
    hang(466, 190, -6, 104, CORAL, WHITE); hang(296, 120, 10, 88, 0xf4efe0, 0x3b78c9);
}
/** A stool with bottles, a shelf over the tub's end, the scales, a potted fern: things to fly round. */
function smallThings({ enamel: shiny, plain: matt, wood, fabric, leaves, tags }) {
    const s = inside(wood, 470, 0, 60);
    s(cyl(50, 50, 12, 28), OAK, 0, 144, 0); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; s(cyl(6, 8, 144, 10), 0x9f7344, Math.cos(a) * 38, 70, Math.sin(a) * 38, { rz: Math.cos(a) * 0.09, rx: -Math.sin(a) * 0.09 }); } s(new THREE.TorusGeometry(40, 4, 6, 24), 0x9f7344, 0, 58, 0, { rx: Math.PI / 2 });
    bottle(shiny, tags, 452, 150, 48, 17, 70, 0x57b8d6, WHITE, 0, 'foam', -2.5); bottle(shiny, tags, 492, 150, 72, 13, 52, CORAL, SUN, 1, 'sea', -2.2); matt.push(put(cushion(34, 18, 24, 7), 0xf7d774, 470, 159, 88, { ry: 0.5 }));
    // The shelf on the north wall
    wood.push(put(cushion(210, 10, 60, 3), OAK, 420, 420, 588)); for (const dx of [-70, 70]) shiny.push(put(profile([[0, 0], [44, 0], [0, -40]], 7, 1), BRASS, 420 + dx, 414, 618, { ry: Math.PI / 2 }));
    bottle(shiny, tags, 350, 425, 590, 18, 88, 0x7cc77a, WHITE, 0, 'mint', Math.PI); bottle(shiny, tags, 398, 425, 586, 21, 62, 0xb28ad6, 0x5b3f86, 1, 'rose', Math.PI); bottle(shiny, tags, 442, 425, 592, 15, 98, SUN, CORAL, 0, 'sun', Math.PI);
    matt.push(put(cushion(48, 34, 30, 9, 3), 0xf2c14e, 494, 442, 588)); for (let i = 0; i < 16; i++) matt.push(put(ball(2 + (i % 3), 6), 0xc7962c, 474 + (i * 13) % 40, 430 + (i * 7) % 26, 572.6));
    // Scales, slippers
    shiny.push(put(cushion(112, 14, 100, 6), 0xe6eaea, -330, 9, -480), put(cushion(96, 3, 84, 3), MINT, -330, 17, -480), put(cyl(21, 21, 3, 28), CHROME, -330, 19, -508)); tags.push(tag('dial', new THREE.CircleGeometry(18, 28).rotateX(-Math.PI / 2), -330, 20.8, -508)); for (let i = -4; i <= 4; i++) matt.push(put(cushion(3, 2, 40, 1), 0x6fb5ab, -330 + i * 9, 18.6, -460));
    for (const k of [-1, 1]) { const at = inside(fabric, 60 + k * 27, 0, -150 + k * 9, { ry: 0.3 + k * 0.12 }); at(cushion(34, 8, 84, 7), 0x5b94d6, 0, 5, 0); at(ball(20, 14), 0x8fbcec, 0, 12, 18, { sy: 0.8, sz: 1.25 }); at(ball(6, 10), WHITE, 0, 28, 24); }
    // The fern on the window sill side, in its pot on the floor
    const x = -545, z = 60 - 170; matt.push(put(lathe([[0, 0], [30, 0], [42, 62], [46, 64], [46, 74], [38, 74], [36, 66], [0, 64]], 24), CORAL, x, 0, z));
    matt.push(put(cyl(37, 37, 3, 22), 0x5a4030, x, 67, z), put(lathe([[30, 0], [50, 3], [54, 8], [50, 8], [44, 5]], 28), CORAL, x, 0, z));
    const rnd = stream(68);
    for (let i = 0; i < 24; i++) frond(leaves, [x, 66, z], i * 2.4, 36 + (i % 4) * 14, 52 + (i % 5) * 20, 12, 25, rnd);
}
/** One frond of a fern: a bent stem with a leaflet to either side at every step, smaller towards the tip. */
function frond(leaves, [x, y, z], a, r, h, steps, size, rnd) {
    const c = Math.cos(a), n = Math.sin(a), curve = new THREE.CatmullRomCurve3([[0, 0, 0], [c * r * 0.4, h, n * r * 0.4], [c * r, h * 0.92, n * r], [c * r * 1.36, h * 0.34, n * r * 1.36]].map(q => new THREE.Vector3(...q))), pos = [], green = new THREE.Color([0x4f9a4c, 0x62ab55, 0x3f8444][Math.floor(rnd(0, 3))]);
    leaves.push(put(new THREE.TubeGeometry(curve, 10, 1.1, 4), 0x4a7d3c, x, y, z));
    for (let k = 1; k <= steps * 2; k++) {
        const t = k / (steps * 2 + 1), q = curve.getPoint(t), g = curve.getTangent(t), w = size * Math.sin(Math.min(1, 0.25 + t * 1.6) * Math.PI / 2) * (1.08 - t);
        for (const s of [-1, 1]) { const ex = -n * s * w + g.x * w * 0.3, ez = c * s * w + g.z * w * 0.3, ey = g.y * w * 0.3 - w * 0.22, b = 2.6 + w * 0.06; pos.push(q.x, q.y, q.z, q.x + ex * 0.45 + g.x * b, q.y + ey * 0.2 + g.y * b + 1, q.z + ez * 0.45 + g.z * b, q.x + ex, q.y + ey, q.z + ez, q.x, q.y, q.z, q.x + ex, q.y + ey, q.z + ez, q.x + ex * 0.45 - g.x * b, q.y + ey * 0.2 - g.y * b + 1, q.z + ez * 0.45 - g.z * b); }
    }
    const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.computeVertexNormals(); leaves.push(put(leaf, green, x, y, z));
}
/** `name` is its label, turned to look along `yaw`. */
function bottle(shiny, tags, x, y, z, r, h, color, cap, pump, name, yaw) {
    shiny.push(put(lathe([[0, 0], [r * 0.92, 0], [r, 4], [r, h * 0.7], [r * 0.8, h * 0.84], [r * 0.36, h * 0.92], [r * 0.36, h], [0, h]], 20), color, x, y, z));
    tags.push(tag(name, new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.44, 14, 1, true, yaw - 1.25, 2.5), x, y + h * 0.4, z));
    if (pump) shiny.push(put(cyl(r * 0.42, r * 0.42, 6, 12), cap, x, y + h + 2, z), put(cyl(2, 2, 14, 8), WHITE, x, y + h + 10, z), put(cushion(r * 1.3, 5, 9, 2), cap, x - r * 0.3, y + h + 18, z));
    else shiny.push(put(cyl(r * 0.5, r * 0.55, 13, 16), cap, x, y + h + 5, z));
}

/** A flat picture from the sheet: `geo` wears the whole cell `name`, its middle at x, y, z. */
function tag(name, geo, x, y, z) {
    const [cx, cy, w, h] = CELLS[name], uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + 1 + uv.getX(i) * (w - 2)) / SHEET[0], 1 - (cy + 1 + (1 - uv.getY(i)) * (h - 2)) / SHEET[1]);
    return geo.translate(x, F + y, z);
}
function join(list) {
    const out = new THREE.BufferGeometry(), flat = list.map(g => (g.index ? g.toNonIndexed() : g));
    for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const all = new Float32Array(flat.reduce((k, g) => k + g.attributes[name].array.length, 0)); let o = 0; for (const g of flat) { all.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(all, n)); }
    return out;
}

// --- What hangs on the walls, what lies on the floor ---
function walls({ wood, fabric, metal, tags }) {
    for (const [name, x, y, w] of [['whale', -300, 566, 118], ['ship', -90, 578, 140], ['horse', 120, 562, 112]]) {
        const h = w * 256 / 224, z = -613; tags.push(tag(name, new THREE.PlaneGeometry(w, h), x, y, z + 4));
        for (const s of [-1, 1]) wood.push(put(cushion(9, h + 16, 12, 3), 0x9f7344, x + s * (w / 2 + 3), y, z), put(cushion(w + 14, 9, 12, 3), 0x9f7344, x, y + s * (h / 2 + 3), z));
    }
    const c = [-612, 585, 262]; metal.push(put(new THREE.TorusGeometry(47, 5, 10, 40), BRASS, ...c, { ry: Math.PI / 2 }), put(cyl(47, 47, 6, 36), BRASS, c[0] - 3, c[1], c[2], { rz: Math.PI / 2 })); tags.push(tag('clock', new THREE.CircleGeometry(45, 36).rotateY(Math.PI / 2), c[0] + 2, c[1], c[2]));
    tags.push(tag('sign', new THREE.PlaneGeometry(66, 44), 470, 540, -599.5));
    // A dressing gown on the door's hook, its cord hanging
    metal.push(put(tube([[470, 474, -606], [470, 470, -590], [470, 478, -586]], 2.6, 8, 8), BRASS, 0, 0, 0));
    const robe = (nu, nv, at, color = 0x6c9fbe) => fabric.push({ geo: cloth(nu, nv, at, () => [1, 1, 1]).geo, t: {}, color });
    robe(40, 14, (u, v) => { const a = (u - 0.5) * 2, w = mix(12, 36, Math.min(1, v * 6) ** 0.5) + v * 22; return [470 + a * w, 466 - v * 262 - Math.abs(a) * 14 * (1 - v), -594 + (1 - a * a) * 15 * (0.4 + v) + Math.sin(u * 24) * 3.4 * v]; });
    for (const s of [-1, 1]) { // sleeves with turned-up cuffs, a white collar
        robe(12, 10, (u, v) => { const a = u * Math.PI; return [470 + s * (34 + v * 22 + Math.cos(a) * (11 + 4 * v)), 452 - v * 150 - Math.max(0, s * Math.cos(a)) * 10 * (1 - v), -597 + Math.sin(a) * 17]; });
        robe(12, 2, (u, v) => { const a = u * Math.PI; return [470 + s * (56 + Math.cos(a) * 18), 312 - v * 24, -597 + Math.sin(a) * 20]; }, 0xf4efe0);
        robe(3, 12, (u, v) => [470 + s * (9 - v * 9 + (u - 0.5) * 11), 468 - v * 134, -577 + 9 * Math.sin(v * 2.4) + u * 1.5], 0xf4efe0);
    }
    fabric.push(put(tube([[430, 330, -574], [452, 322, -569], [474, 326, -568], [492, 320, -570], [508, 330, -576]], 3.4, 14, 6), 0xf4efe0, 0, 0, 0), put(tube([[474, 326, -567], [470, 290, -566], [476, 250, -567]], 2.8, 10, 6), 0xf4efe0, 0, 0, 0), put(tube([[474, 326, -567], [486, 296, -566], [488, 262, -568]], 2.8, 10, 6), 0xf4efe0, 0, 0, 0));
    // The pipes to the taps, up the end of the tub
    for (const s of [-1, 1]) { metal.push(put(cyl(5, 5, 226, 12), BRASS, -482, 113, 355 + s * 30), put(cyl(11, 13, 5, 18), BRASS, -482, 3, 355 + s * 30), put(cyl(8, 8, 10, 14), BRASS, -482, 120, 355 + s * 30)); }
    // On the window sill
    const shell = lathe([[0, 0], [9, 2], [13, 7], [8, 15], [9, 17], [5, 24], [0, 31]], 14); wood.push(put(shell, 0xf0c0a8, -170, 500, 648, { rz: 0.5 }));
    for (const [x, col] of [[-318, 0xe0745c], [-268, 0x4a93a8]]) wood.push(put(lathe([[0, 0], [13, 0], [18, 24], [20, 24], [20, 29], [15, 29], [0, 26]], 20), col, x, 497, 646));
}
function floorThings(group, { fabric, leaves }) {
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(330, 206).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: bathMat(), roughness: 1 })); mat.position.set(-90, F + 5.2, -20); mat.receiveShadow = true; group.add(mat);
    fabric.push(put(cushion(334, 9, 210, 4), 0xf4ead4, -90, 0.4, -20)); for (let i = 0; i < 44; i++) for (const s of [-1, 1]) fabric.push(put(new THREE.BoxGeometry(12, 2.4, 2.6), 0xf4ead4, -90 + s * 172, 2, -120 + i * 4.65, { ry: noise(i, s) * 0.8 - 0.4 }));
    // A towel dropped by the tub
    const hill = (u, v) => noise(u * 4.2 + 3, v * 4.2) * 17 * Math.sin(u * Math.PI) ** 0.6 * Math.sin(v * Math.PI) ** 0.6 + 1.6, c = new THREE.Color(0x8fd0c4), b = new THREE.Color(WHITE);
    const drop = cloth(30, 22, (u, v) => { const x = (u - 0.5) * 128 + Math.sin(v * 6) * 9, z = (v - 0.5) * 84 + Math.sin(u * 7) * 7; return [250 + x * 0.94 - z * 0.34, hill(u, v), 40 + z * 0.94 + x * 0.34]; }, () => [1, 1, 1]).geo;
    fabric.push({ geo: drop, t: {}, color: smooth(([x, , z]) => { const q = (x - 250) * 0.94 + (z - 40) * 0.34; return Math.abs(Math.abs(q) - 48) < 5 ? b : c; }) });
    // Leaves for the pots on the sill
    const rnd = stream(69); for (let i = 0; i < 26; i++) leaves.push(put(ball(1, 7), [0x7fb870, 0x8fc78a, 0x6aa566][i % 3], -318 + Math.cos(i * 2.4) * (3 + i * 0.5), 528 + 9 - i * 0.2, 646 + Math.sin(i * 2.4) * (3 + i * 0.5), { sx: 3, sy: 8, sz: 3, rx: Math.sin(i * 2.4) * 0.7, rz: -Math.cos(i * 2.4) * 0.7 }));
    for (let i = 0; i < 9; i++) frond(leaves, [-268, 524, 646], i * 2.4, 12, 22 + i % 3 * 6, 5, 9, rnd);
    // Puddles: only a shine on the tiles
    const pool = (x, z, r, seed) => new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU, q = r * (0.62 + 0.62 * noise(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4 + seed)); return new THREE.Vector2(Math.cos(a) * q * 1.3, Math.sin(a) * q); }))).rotateX(-Math.PI / 2).translate(x, F + 0.9, z);
    const wet = new THREE.Mesh(join([pool(112, 70, 34, 1), pool(168, 88, 15, 5), pool(-330, 66, 24, 9), pool(-372, 46, 9, 12), pool(150, 20, 7, 15)]), shiny(new THREE.MeshStandardMaterial({ color: 0x3c7f8a, roughness: 0.03, transparent: true, opacity: 0.42, depthWrite: false }), 1.6)); wet.receiveShadow = true; group.add(wet);
}

const TERRY = [0.02, 0.98, 0, 5, 0.42, 0]; // a finish of core/skins.js: the weave of CLOTH, fainter
/** The parts of a list as the look kit takes them, each placed where it belongs. */
const placed = (list, finish) => list.map(({ geo, color, t }) => {
    if (Object.keys(t).length) geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(t.x ?? 0, t.y ?? 0, t.z ?? 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, t.order ?? 'XYZ')), new THREE.Vector3(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1)));
    return { geo, color, finish };
});
let stir = null;
export const stirBathroom = s => stir?.(s);
export const buildBathroom = arena => {
    const group = new THREE.Group(), on = { enamel: [], metal: [], plain: [], white: [], wood: [], fabric: [], leaves: [], lamps: [], tags: [] };
    group.name = 'toybox:bathroom';
    const { dazzle, tick } = buildShell(group, on); stir = tick;
    tub(on.enamel, on.tags); basin(on); const glass = mirror(group); toilet(on); washer(on); basket(on); towels(on); smallThings(on); walls(on); floorThings(group, on);
    on.metal.push(put(cyl(66, 58, 14, 32), BRASS, CEILING_LAMP[0], 753, CEILING_LAMP[2])); on.lamps.push(put(ball(56, 24), 0xfff0cc, ...CEILING_LAMP, { sy: 0.5 }));
    // What was made of chrome or brass goes with the metal
    for (const name of ['enamel', 'plain', 'wood']) on[name] = on[name].filter(o => !METALS.has(o.color) || !on.metal.push(o));
    const both = { side: THREE.DoubleSide }, mirrored = quality().detail;
    const add = (geo, material, shadow = true) => { const mesh = new THREE.Mesh(geo, material); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); };
    const glazed = groundShade(bake(on.enamel), 50, 0.74), n = glazed.attributes.normal; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.01)) n.setXYZ(i, 0, 1, 0); // the slivers in the middle of the tub
    add(glazed, shiny(kitMaterial({ flatShading: false, roughness: 0.12, metalness: 0, ...both }), 0.42));
    add(groundShade(bake(on.metal), 50, 0.74), shiny(kitMaterial({ flatShading: false, roughness: 0.16, metalness: mirrored ? 1 : 0.35, ...both }), 1.25));
    add(groundShade(look([placed(on.white, [0.05, 0.5, 0, 1, 0, 0]), placed(on.plain, PLASTIC), placed(on.wood, WOOD), placed(on.fabric, TERRY), placed(on.leaves, PLAIN), placed(on.lamps, LAMP)], { tile: 60 }), 50, 0.74), newLookMaterial(both));
    add(join(on.tags), new THREE.MeshStandardMaterial({ map: labels(), roughness: 0.45, metalness: 0, alphaTest: 0.5 }), false);
    group.add(contactShadows(arena.solids.filter(s => !s.noShade)));
    capture(group, BATHROOM.sky, dazzle, [glass]);
    return { group, blades: null };
};
