/**
 * The kitchen's shell: floor, tiled and limewashed walls, the boarded ceiling with its beams, the window with the orchard behind it, the
 * door, and the sun that comes in.
 *
 *   buildShell(group, on, stickers)   adds the surfaces to `group` and pushes the woodwork on the lists of parts `on` → { dazzle, tick(t, clear) }
 *                                     dazzle: the materials that are light itself (kitchenShine.js) · tick: curtain, apple branch and dust at
 *                                     the time `t`; `clear` is 0 in thick steam, where no sunbeam is seen, … 1
 *   LAMPS                             where the lamps hang: [x, y, z, reach]
 * How light lies in the room is painted into the corners of the surfaces (daylight): dim where walls meet, warm round the lamps and the
 * fire. The window is a real hole; its two sashes move, and are in kitchenModels.js.
 */
import { groundLevel } from '../../config.js';
import { ball, block, cloth, cushion, cyl, glows, mix, noise, put, sheet, stream, tube } from '../../world/roomKit.js';
import { HALL, HOOD } from './kitchenMap.js';
import * as paint from './kitchenPaint.js';
import { shiny } from './kitchenShine.js';

const F = groundLevel, { x: X, z: Z, h: H } = HALL, TAU = Math.PI * 2, OAK = 0xb98556, CREAM = 0xfaf3df;
const TILE = 47.25, DADO = 8 * TILE, RAIL = DADO + 44;
const HOLE = { z0: -80, z1: 200, y0: 346, y1: 586, deep: 50 };
export const LAMPS = [[0, H - 40, -110, 260], [-120, HOOD.y - 20, 520, 130], [120, HOOD.y - 20, 520, 130]];
/** Towards the sun (as in kitchenMap.js): over the orchard, and so high that its light passes under the edge of the table. */
const FIRE = [455, 90, -440], SUN = [-0.6, 0.62, 0.2];

/** Light at a point of a surface whose normal is along `axis` (0 x, 1 y, 2 z): → [r, g, b], a factor on the paint. */
function daylight(x, y, z, axis) {
    const near = [[X - Math.abs(x)], [y, H - y], [Z - Math.abs(z)]]; let k = 1.08;
    near.forEach((list, a) => { if (a !== axis) for (const d of list) k *= 1 - 0.32 * Math.exp(-d / 44) - 0.1 * Math.exp(-d / 170); });
    let warm = 0; for (const [a, b, c, reach] of LAMPS) warm += 0.24 * Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / (reach * reach));
    const fire = 0.55 * Math.exp(-((x - FIRE[0]) ** 2 + (y - FIRE[1]) ** 2 + (z - FIRE[2]) ** 2) / 9000), cool = axis === 0 && x < 0 ? 0 : 0.13 * Math.exp(-((x + X) ** 2 + (y - 466) ** 2 + (z - 60) ** 2) / 260000);
    if (z > 400 && axis === 2 && Math.abs(x) < 220 && y > HOOD.y) k *= 0.82; // behind the hood
    return [k * (1 + cool * 0.8) + warm + fire, k * (1 + cool) + warm * 0.82 + fire * 0.5, k * (1 + cool * 1.1) + warm * 0.48 + fire * 0.12];
}
/** Places for a grid's lines: close together at both ends, where the light changes. */
function lines(lo, hi, more = []) {
    const out = new Set([lo, hi, ...more]), n = Math.max(1, Math.round((hi - lo) / 80));
    for (const d of [16, 40, 80]) if (d < (hi - lo) * 0.3) { out.add(lo + d); out.add(hi - d); }
    for (let i = 1; i < n; i++) { const v = lo + (hi - lo) * i / n; if (v - lo > 100 && hi - v > 100) out.add(v); }
    return [...out].sort((a, b) => a - b);
}
/** One geometry out of flat grids: add(us, vs, at(u, v) → [x, y, z], normal, uv(u, v), skip(u, v)) */
function grids() {
    const pos = [], nor = [], uv = [], col = [], index = [];
    return {
        add(us, vs, at, n, map, skip = () => false) {
            const from = pos.length / 3, axis = n.findIndex(v => v), cols = us.length, [a, b, c] = [at(us[0], vs[0]), at(us[1], vs[0]), at(us[0], vs[1])].map(q => new THREE.Vector3(...q)), flip = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...n)) < 0;
            for (const v of vs) for (const u of us) { const [x, y, z] = at(u, v); pos.push(x, F + y, z); nor.push(...n); uv.push(...map(u, v)); col.push(...daylight(x, y, z, axis)); }
            for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < cols - 1; i++) {
                if (skip((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue;
                const p = from + j * cols + i, q = p + 1, r = p + cols; if (flip) index.push(p, r, q, q, r, r + 1); else index.push(p, q, r, q, r + 1, r);
            }
            return this;
        },
        mesh(material) {
            const g = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
            g.setIndex(index); const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
        },
    };
}
/** (u runs to the right as the wall is seen from the room.) */
const WALLS = [
    { at: (u, y) => [u, y, -Z], n: [0, 0, 1], half: X }, { at: (u, y) => [-u, y, Z], n: [0, 0, -1], half: X },
    { at: (u, y) => [-X, y, -u], n: [1, 0, 0], half: Z, hole: true }, { at: (u, y) => [X, y, u], n: [-1, 0, 0], half: Z },
];
/** Every tile of a picture that holds n × n of them gets a tint of its own. */
function tinted(material, n, a, b) {
    material.onBeforeCompile = s => {
        s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
            { vec2 cell = mod(floor(vMapUv * ${n}.0), 61.0); float q = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 437.585), p = fract(q * 57.31);
              diffuseColor.rgb *= mix(vec3(${a}), vec3(${b}), q) * (0.94 + 0.1 * p); }`);
    };
    material.customProgramCacheKey = () => `kitchen.tint.${n}.${a}.${b}`;
    return material;
}
const glazed = (map, roughness) => new THREE.MeshStandardMaterial({ map, roughness, metalness: 0, vertexColors: true });

function surfaces(group) {
    const flat = (half, y, n, w) => [lines(-X, X), lines(-half, half), (x, z) => [x, y, z], n, (x, z) => [x / w, -z / w]];
    group.add(grids().add(...flat(Z, 0, [0, 1, 0], 200)).mesh(shiny(tinted(glazed(paint.floorTiles(), 0.4), 2, '0.90, 0.89, 0.88', '1.03, 1.0, 0.96'), 0.22)));
    group.add(grids().add(...flat(Z, H, [0, -1, 0], 260)).mesh(new THREE.MeshLambertMaterial({ map: paint.ceilingBoards(), vertexColors: true, emissive: 0x2c2820 })));
    const tiles = grids(), band = grids(), lime = grids();
    for (const { at, n, half, hole } of WALLS) {
        const gap = hole ? [-HOLE.z0, -HOLE.z1] : [], us = lines(-half, half, gap), open = (u, y) => hole && -u > HOLE.z0 && -u < HOLE.z1 && y > HOLE.y0 && y < HOLE.y1;
        tiles.add(us, lines(0, DADO, hole ? [HOLE.y0] : []), at, n, (u, y) => [(u + half) / (4 * TILE), y / (4 * TILE)], open);
        band.add(us, [DADO, RAIL], at, n, (u, y) => [(u + half) / 433, (y - DADO) / (RAIL - DADO)], open);
        lime.add(us, lines(RAIL, H, hole ? [HOLE.y1] : []), at, n, (u, y) => [(u + half) / 300, (y - RAIL) / 300], open);
    }
    group.add(tiles.mesh(shiny(tinted(glazed(paint.wallTiles(), 0.2), 4, '0.82, 0.93, 0.88', '1.10, 1.05, 0.98'), 0.34)), band.mesh(shiny(glazed(paint.frieze(), 0.3), 0.25)), lime.mesh(new THREE.MeshLambertMaterial({ map: paint.plaster(), vertexColors: true })));
}

/** A timber cut with an axe: its faces are not quite flat and its edges not quite straight. */
function hewn(w, h, d, seed) {
    const size = [w, h, d], g = new THREE.BoxGeometry(w, h, d, ...size.map(v => Math.max(1, Math.min(18, Math.round(v / 50))))), p = g.attributes.position, long = size.indexOf(Math.max(...size));
    for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) if (k !== long) { const t = p.getComponent(i, long) * 0.021 + seed * 7.3; p.setComponent(i, k, p.getComponent(i, k) * (0.9 + 0.17 * noise(t, k * 5 + Math.sign(p.getComponent(i, k)) * 3)) + (noise(t * 0.5, k * 9 + 2) - 0.5) * 3); }
    g.computeVertexNormals(); return g;
}
function timber({ wood, white, metal }) {
    [-480, -160, 160, 480].forEach((x, i) => {
        wood.push(put(hewn(36, 36, 2 * Z, i + 1), OAK, x, H - 18, 0));
        for (const s of [-1, 1]) { white.push(put(cushion(60, 14, 26, 4), CREAM, x, H - 44, s * (Z - 12))); metal.push(put(block(40, 40, 5), 0x4a4d52, x, H - 18, s * 380)); }
    });
    // A skirting of brick red tiles, a rail over the painted border, a cornice
    for (const { at, half, hole } of WALLS) for (const [y, h, d, list, c] of [[12, 24, 6, white, 0xb9694a], [26, 5, 8, white, 0xcf8a66], [RAIL + 2, 7, 7, white, CREAM], [H - 7, 14, 14, white, CREAM]]) {
        const [x, , z] = at(0, 0), side = Math.abs(x) > 1, whole = 2 * half, runs = hole && y > HOLE.y0 && y < HOLE.y1 ? [[-Z, HOLE.z0 - 16], [HOLE.z1 + 16, Z]] : [[-whole / 2, whole / 2]];
        for (const [a, b] of runs) list.push(put(block(side ? d : b - a, h, side ? b - a : d), c, side ? x - Math.sign(x) * d / 2 : (a + b) / 2, y, side ? (a + b) / 2 : z - Math.sign(z) * d / 2));
    }
}

// --- The window ---
function opening(group, { white, metal }, dazzle) {
    const { z0, z1, y0, y1, deep } = HOLE, y = (y0 + y1) / 2, z = (z0 + z1) / 2, w = z1 - z0, h = y1 - y0, out = -X - deep / 2;
    const view = new THREE.MeshBasicMaterial({ map: paint.orchard() }); dazzle.push(view);
    group.add(sheet(1320, 880, view, -X - 470, y + 20, z - 20, { rx: 0, ry: Math.PI / 2 }));
    for (const [a, b, c, d] of [[y, z0 - 4, h + 16, 8], [y, z1 + 4, h + 16, 8], [y1 + 4, z, 8, w], [y0 - 4, z, 8, w]]) white.push(put(new THREE.BoxGeometry(deep, c, d), 0xf0e6cc, out, a, b));
    for (const [a, b, c, d] of [[y, z0 - 12, h + 26, 24], [y, z1 + 12, h + 26, 24], [y1 + 13, z, 26, w + 64]]) white.push(put(cushion(12, c, d, 4), CREAM, -X + 5, a, b)); white.push(put(cushion(20, 9, w + 78, 3), CREAM, -X + 9, y1 + 29, z));
    // The sill in the room is a solid (kitchenMap.js); outside there is one of tin, with a box of geraniums on it
    white.push(put(cushion(52, 14, 416, 4), CREAM, -X + 23, 337, z), put(cushion(30, 10, 396, 3), 0xe4d6b4, -X + 14, 326, z), put(block(40, 4, w + 10), 0x8f9aa0, -X - deep - 14, y0 - 6, z, { rz: 0.12 }));
    metal.push(put(cyl(4, 4, 392, 12), 0xd9ae5a, -X + 34, 676, z, { rx: Math.PI / 2 })); for (const s of [-1, 1]) metal.push(put(ball(8, 14), 0xd9ae5a, -X + 34, 676, z + s * 199), put(cushion(34, 6, 6, 2), 0xd9ae5a, -X + 17, 676, z + s * 178));
}
/** A deep valance of lace over the window and a gingham tie on either side, stirring in the draught: → tick(t) */
function curtains(group) {
    const nu = 64, nv = 8, z = (HOLE.z0 + HOLE.z1) / 2, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 6);
    const lay = t => {
        for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, i++) { const u = k / nu, v = j / nv, stir = v * v * (Math.sin(t * 0.8 + u * 3) * 6 + Math.sin(t * 1.7 + u * 9) * 2); p.setXYZ(i, -X + 34 + Math.sin(u * 82) * (3 + 3 * v) + stir, F + 680 - v * 92, z + 186 - u * 372); }
        p.needsUpdate = true;
    };
    lay(0); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: paint.lace(), side: THREE.DoubleSide, alphaTest: 0.45, emissive: 0x4a4438 })); mesh.frustumCulled = false; group.add(mesh);
    return lay;
}
const sideCurtains = ({ check }) => { for (const s of [-1, 1]) check.push(cloth(20, 16, (u, v) => { const tie = 1 - 0.62 * Math.exp(-(((v - 0.72) / 0.16) ** 2)), w = 44 * tie * (0.8 + 0.2 * v); return [-X + 30 + Math.sin(u * 25) * 5 * tie, 676 - v * 262, 60 + s * (188 - u * w)]; }, u => { const k = 0.86 + 0.14 * Math.sin(u * 25); return [k, k, k]; })); };
/** A branch of the nearest tree reaches to the window: → tick(t) */
function branch(group) {
    const r = stream(71), pos = [], col = [], c = new THREE.Color(), arm = new THREE.Group(), twig = [];
    const curveOf = pts => new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), limbs = [curveOf([[0, 0, 0], [6, 40, -70], [24, 62, -150], [30, 58, -230]]), curveOf([[6, 40, -70], [30, 26, -110], [44, 0, -160]]), curveOf([[24, 62, -150], [40, 86, -180], [52, 96, -225]])];
    for (const [i, q] of limbs.entries()) { twig.push(new THREE.Mesh(new THREE.TubeGeometry(q, 14, 4.4 - i * 1.4, 6), new THREE.MeshLambertMaterial({ color: 0x6a4c36 })));
        for (let k = 0; k < (i ? 34 : 60); k++) { const o = q.getPoint(r(0.12, 1)), a = r(0, TAU), l = r(13, 21), dir = new THREE.Vector3(Math.cos(a), r(-0.7, 0.5), Math.sin(a)).normalize(), side = new THREE.Vector3(r(-1, 1), r(-1, 1), r(-1, 1)).cross(dir).normalize().multiplyScalar(l * 0.32), mid = o.clone().addScaledVector(dir, l * 0.5), tip = o.clone().addScaledVector(dir, l); c.set([0x8fc05a, 0x6ea648, 0xa7cf6c, 0x5d963f][k % 4]); for (const v of [o, mid.clone().add(side), tip, o, tip, mid.clone().sub(side)]) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    arm.add(...twig, new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    const red = new THREE.MeshLambertMaterial({ color: 0xd8382c, emissive: 0x3a0c08 }); for (const [i, k] of [[0, 0.62], [0, 0.95], [1, 0.95], [2, 0.6]]) { const m = new THREE.Mesh(ball(11, 14), red); m.position.copy(limbs[i].getPoint(k)); m.position.y -= 15; arm.add(m); }
    arm.position.set(-X - 150, F + 560, 270); group.add(arm);
    return t => { arm.rotation.set(Math.sin(t * 0.7) * 0.025 + Math.sin(t * 1.9) * 0.008, Math.sin(t * 0.5) * 0.03, 0); };
}
/** The window's light: its shape on the floor, the beam to it, dust that floats in the beam: → tick(t, clear) */
function sunbeam(group) {
    const { z0, z1, y0, y1 } = HOLE, at = (u, v, k) => { const y = mix(y0, y1, v), z = mix(z0, z1, u), t = k * (y - 1.6) / SUN[1]; return [-X - SUN[0] * t, F + y - SUN[1] * t, z - SUN[2] * t]; };
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }, one = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const quad = (points, uvs, material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2)); g.setIndex(points.flatMap((_, i) => (i % 4 ? [] : [i, i + 1, i + 2, i, i + 2, i + 3]))); const m = new THREE.Mesh(g, material); m.renderOrder = 1; group.add(m); return material; };
    const patch = quad([at(0, 0, 1), at(1, 0, 1), at(1, 1, 1), at(0, 1, 1)], one, new THREE.MeshBasicMaterial({ map: paint.sunPatch(), ...add }));
    const beam = new THREE.ShaderMaterial({ ...add, uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vUv; uniform float uK; void main() { float e = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x); gl_FragColor = vec4(vec3(1.0, 0.88, 0.62) * e * uK * mix(0.045, 0.012, vUv.y), 1.0); }' });
    delete beam.fog;
    quad([0.12, 0.38, 0.62, 0.88].flatMap(v => [at(0, v, 0), at(1, v, 0), at(1, v, 1), at(0, v, 1)]), Array.from({ length: 4 }, () => one).flat(), beam);
    const rnd = stream(67), n = 80, motes = Array.from({ length: n }, () => [rnd(0.06, 0.94), rnd(0.06, 0.94), rnd(0.05, 0.96), rnd(0, TAU)]), pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffeec0, size: 2.4, transparent: true, depthWrite: false })); dust.frustumCulled = false; dust.renderOrder = 2; group.add(dust);
    return (t, clear) => {
        patch.color.setRGB(0.36 * clear, 0.28 * clear, 0.14 * clear); beam.uniforms.uK.value = clear; dust.material.opacity = 0.55 * clear; dust.visible = clear > 0.02;
        if (dust.visible) { motes.forEach(([u, v, k, a], i) => { const [x, y, z] = at(u, v, k); pos[i * 3] = x + Math.sin(t * 0.21 + a) * 14; pos[i * 3 + 1] = y + Math.sin(t * 0.34 + a * 3) * 11; pos[i * 3 + 2] = z + Math.cos(t * 0.17 + a * 2) * 14; }); geo.attributes.position.needsUpdate = true; }
    };
}

/** The door in the south wall, between dresser and embroidery: glass above, boards below, an apron on its hook. */
function door({ white, metal, fabric, glass }, { stick }) {
    const x = -350, z = -Z + 5, MINT = 0xb9dcc8;
    white.push(put(block(176, 506, 8), CREAM, x, 253, z)); for (const s of [-1, 1]) white.push(put(cushion(18, 532, 16, 5), MINT, x + s * 97, 266, z + 2)); white.push(put(cushion(222, 22, 18, 5), MINT, x, 522, z + 2), put(cushion(236, 9, 24, 3), CREAM, x, 537, z + 4));
    for (let i = 0; i < 7; i++) white.push(put(block(18, 196, 4), MINT, x - 60 + i * 20, 116, z + 4.4)); for (const s of [-1, 1]) white.push(put(cushion(16, 480, 7, 3), CREAM, x + s * 78, 254, z + 5));
    for (const y of [16, 224, 246, 484]) white.push(put(cushion(156, y === 224 || y === 246 ? 16 : 20, 7, 3), CREAM, x, y, z + 5)); glass.push(put(block(142, 222, 3), 0xb4d3da, x, 365, z + 4)); for (const y of [328, 404]) white.push(put(cushion(142, 7, 6, 2), CREAM, x, y, z + 6)); white.push(put(cushion(7, 222, 6, 2), CREAM, x, 365, z + 6));
    stick('garland', 196, 43, x, 566, z - 1); metal.push(put(cushion(20, 60, 4, 2), 0xd9ae5a, x + 78, 236, z + 9), put(cyl(4, 4, 14, 12), 0xd9ae5a, x + 78, 250, z + 15, { rx: Math.PI / 2 }), put(cushion(34, 7, 7, 3), 0xd9ae5a, x + 64, 250, z + 21)); for (const y of [80, 420]) metal.push(put(cyl(4, 4, 30, 10), 0xd9ae5a, x - 88, y, z + 10));
    // The apron, on a hook between the door and the embroidery
    const X0 = 166; metal.push(put(tube([[X0, 452, -Z + 2], [X0, 448, -Z + 14], [X0, 456, -Z + 18]], 2.4, 8, 8), 0xd9ae5a, 0, 0, 0));
    fabric.push(cloth(26, 16, (u, v) => { const a = (u - 0.5) * 2, w = v < 0.34 ? 17 + v * 20 : 40 + (v - 0.34) * 22; return [X0 + a * w, 432 - v * 214, -Z + 9 + (1 - a * a) * 8 + Math.sin(u * 21) * 4 * v]; }, (u, v) => { const k = 0.82 + 0.18 * Math.sin(u * 21), edge = v > 0.93 || (v > 0.34 && v < 0.38); return edge ? [0.9 * k, 0.86 * k, 0.76 * k] : [0.12 * k, 0.26 * k, 0.52 * k]; }), put(tube([[X0 - 16, 432, -Z + 10], [X0 - 5, 450, -Z + 14], [X0 + 5, 450, -Z + 14], [X0 + 16, 432, -Z + 10]], 1.8, 14, 6), 0xf4ecd8, 0, 0, 0));
    fabric.push(cloth(8, 6, (u, v) => [X0 - 16 + u * 32, 322 - v * 36, -Z + 21 + Math.sin(u * Math.PI) * 5], () => [0.86, 0.8, 0.68]));
}

export function buildShell(group, on, stickers) {
    const dazzle = [], { stick } = stickers;
    surfaces(group); timber(on); opening(group, on, dazzle); sideCurtains(on); door(on, stickers);
    // Painted straight on the limewash: bouquets on either side of the window and of the clock; among the tiles a few with a picture
    stick('bouquet', 120, 120, -X + 1, 520, 330, { ry: Math.PI / 2 }); stick('bouquet2', 120, 120, -X + 1, 530, -232, { ry: Math.PI / 2 }); stick('bouquet2', 118, 118, X - 1, 560, -330, { ry: -Math.PI / 2 }); stick('bouquet', 118, 118, X - 1, 545, 20, { ry: -Math.PI / 2 }); stick('garland', 250, 50, 420, 625, -Z + 1);
    const rnd = stream(72); for (const [w, { at, n, half }] of WALLS.entries()) for (let i = 0; i < 11; i++) {
        const cell = 1 + i * 2 + Math.floor(rnd(0, 2)), row = 2 + Math.floor(rnd(0, 6)), u = -half + (cell + 0.5) * TILE, y = (row + 0.5) * TILE; if (u > half - TILE || (w === 1 && Math.abs(u) > 210) || (w === 0 && u > -460 && u < -240) || (w === 2 && row > 5)) continue;
        const [x, , z] = at(u, y); stick(`delft${Math.floor(rnd(0, 6))}`, TILE - 2.4, TILE - 2.4, x + n[0] * 0.9, y, z + n[2] * 0.9, { ry: Math.atan2(n[0], n[2]) });
    }
    group.add(glows([{ at: [-X + 26, 466, 60], w: 620, h: 540, color: 0xfff0c8, k: 0.12, ry: Math.PI / 2 }, { at: [0, H - 3, -110], w: 420, h: 420, color: 0xffe2a4, k: 0.2, rx: Math.PI / 2 }, ...LAMPS.slice(1).map(([x]) => ({ at: [x, 455, Z - 2], w: 230, h: 210, color: 0xffd890, k: 0.26, ry: Math.PI }))]));
    const ticks = [curtains(group), branch(group), sunbeam(group)];
    return { dazzle, tick(t, clear) { for (const f of ticks) f(t, clear); } };
}
