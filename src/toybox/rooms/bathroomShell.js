/**
 * The bathroom's shell: floor, tiled walls, wallpaper, ceiling, the window with the garden behind it, and the sun that comes in.
 *
 *   buildShell(group, wood, white)   adds the surfaces to `group`; what belongs to the woodwork is pushed on the lists of parts → { dazzle, tick(s) }
 *                                    dazzle: the materials that are the window's light (bathroomShine.js) · tick: curtain, dust in the sun
 * How light lies in the room is painted into the corners of the surfaces (daylight): dim where walls meet, warm round the lamps.
 */
import { groundLevel } from '../../config.js';
import { block, cushion, cyl, glows, mix, noise, put, sheet, stream, tube } from '../../world/roomKit.js';
import * as paint from './bathroomPaint.js';
import { shiny } from './bathroomShine.js';

const F = groundLevel, W = 620, H = 760, RAIL = 446, TILE = 49.5, TAU = Math.PI * 2;
const HOLE = { x0: -360, x1: -100, y0: 495, y1: 685, deep: 56 };
export const LAMPS = [[586, 494, -290], [586, 494, -10]], CEILING_LAMP = [0, H - 16, -120];
/** Towards the sun: it stands low behind the garden, and shines over the tub. */
export const SUN = [-0.25, 0.6, 0.8];

/** Light at a point of a wall whose normal is along `axis` (0 x, 1 y, 2 z): → [r, g, b], a factor on the paint. */
function daylight(x, y, z, axis) {
    const near = [[W - Math.abs(x)], [y, H - y], [W - Math.abs(z)]]; let k = 1;
    near.forEach((list, a) => { if (a !== axis) for (const d of list) k *= 1 - 0.34 * Math.exp(-d / 46) - 0.1 * Math.exp(-d / 170); });
    let warm = 0; for (const [a, b, c] of LAMPS) warm += 0.42 * Math.exp(-(((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / 15000));
    warm += 0.2 * Math.exp(-((x - CEILING_LAMP[0]) ** 2 + (y - H) ** 2 + (z - CEILING_LAMP[2]) ** 2) / 60000);
    const cool = 0.16 * Math.exp(-((x + 230) ** 2 + (y - 560) ** 2 + (z - W) ** 2) / 200000);
    k *= 1.1;
    return [k * (1 + cool * 0.8) + warm, k * (1 + cool) + warm * 0.8, k * (1.02 + cool * 1.15) + warm * 0.42];
}
/** Places for a grid's lines: close together at both ends, where the light changes. */
function lines(lo, hi, more = []) {
    const out = new Set([lo, hi, ...more]), near = [14, 36, 74, 130].filter(d => d < (hi - lo) * 0.3), n = Math.max(1, Math.round((hi - lo) / 90));
    for (const d of near) { out.add(lo + d); out.add(hi - d); }
    for (let i = 1; i < n; i++) { const v = lo + (hi - lo) * i / n; if (v - lo > 150 && hi - v > 150) out.add(v); }
    return [...out].sort((a, b) => a - b);
}
/** One geometry out of flat grids: add(us, vs, at(u, v) → [x, y, z], normal, uv(u, v), skip) */
function surfaceOf() {
    const pos = [], nor = [], uv = [], col = [], index = [];
    return {
        add(us, vs, at, n, map, skip = () => false) {
            const from = pos.length / 3, axis = n.findIndex(v => v), cols = us.length;
            const [a, b, c] = [at(us[0], vs[0]), at(us[1], vs[0]), at(us[0], vs[1])].map(q => new THREE.Vector3(...q)), flip = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...n)) < 0;
            for (const v of vs) for (const u of us) { const [x, y, z] = at(u, v); pos.push(x, F + y, z); nor.push(...n); uv.push(...map(u, v)); col.push(...daylight(x, y, z, axis)); }
            for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < cols - 1; i++) {
                if (skip((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue;
                const p = from + j * cols + i, q = p + 1, r = p + cols; if (flip) index.push(p, r, q, q, r, r + 1); else index.push(p, q, r, q, r + 1, r);
            }
            return this;
        },
        mesh(material) {
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index);
            const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
        },
    };
}
const WALLS = [[(u, y) => [u, y, -W], [0, 0, 1]], [(u, y) => [-u, y, W], [0, 0, -1]], [(u, y) => [-W, y, -u], [1, 0, 0]], [(u, y) => [W, y, u], [-1, 0, 0]]];
/** Every tile of a picture that holds n × n of them gets a tint of its own. */
function tinted(material, n, a, b) {
    material.onBeforeCompile = s => {
        s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
            { vec2 cell = mod(floor(vMapUv * ${n}.0), 61.0); float q = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 437.585), p = fract(q * 57.31);
              diffuseColor.rgb *= mix(vec3(${a}), vec3(${b}), q) * (0.94 + 0.1 * p); }`);
    };
    material.customProgramCacheKey = () => `bath.tint.${n}.${a}.${b}`;
    return material;
}
const painted = (map, roughness, more) => new THREE.MeshStandardMaterial({ map, roughness, metalness: 0, vertexColors: true, ...more });

function surfaces(group) {
    const across = lines(-W, W), px = u => (u + W) / (4 * TILE);
    group.add(surfaceOf().add(across, lines(-W, W), (x, z) => [x, 0, z], [0, 1, 0], (x, z) => [x / 206.667, -z / 206.667]).mesh(shiny(tinted(painted(paint.floorTiles(), 0.42), 2, '0.88, 0.90, 0.91', '0.98, 0.97, 0.94'), 0.3)));
    const tiles = surfaceOf(), band = surfaceOf(), paper = surfaceOf();
    for (const [at, n] of WALLS) {
        tiles.add(across, lines(0, 8 * TILE), at, n, (u, y) => [px(u), y / (4 * TILE)]);
        band.add(across, [8 * TILE, RAIL], at, n, (u, y) => [px(u), (y - 8 * TILE) / (RAIL - 8 * TILE)]);
        const north = n[2] < 0, us = north ? lines(-W, W, [-HOLE.x0, -HOLE.x1]) : across, vs = lines(RAIL, H, north ? [HOLE.y0, HOLE.y1] : []);
        paper.add(us, vs, at, n, (u, y) => [(u + W) / 310, (y - RAIL) / 310], (u, y) => north && -u > HOLE.x0 && -u < HOLE.x1 && y > HOLE.y0 && y < HOLE.y1);
    }
    const relief = paint.glazeNormals(); relief.anisotropy = 4;
    group.add(tiles.mesh(shiny(tinted(painted(paint.wallTiles(), 0.17, { normalMap: relief, normalScale: new THREE.Vector2(0.7, 0.7) }), 4, '0.80, 0.90, 0.93', '1.06, 1.03, 1.0'), 0.4)));
    group.add(band.mesh(shiny(painted(paint.frieze(), 0.2), 0.4)), paper.mesh(painted(paint.wallpaper(), 0.95)));
    group.add(surfaceOf().add(across, lines(-W, W), (x, z) => [x, H, z], [0, -1, 0], () => [0, 0]).mesh(new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 1, vertexColors: true, emissive: 0x3a362e })));
}

/** Mouldings: a rail over the tiles, a cornice under the ceiling, a skirting of dark green tiles. */
function mouldings(white, enamel) {
    for (const [at] of WALLS) for (const [y, h, d, list, color] of [[RAIL + 3, 9, 9, enamel, 0x2f6d86], [RAIL + 10, 6, 6, white, 0xfbf6ea], [H - 6, 14, 26, white, 0xfffaf0], [H - 20, 14, 13, white, 0xfbf4e6], [15, 30, 7, enamel, 0x2a6470], [32, 5, 10, enamel, 0x3c8790]]) {
        const [x, , z] = at(0, 0), side = Math.abs(x) > 1;
        list.push(put(cushion(side ? d : 1240, h, side ? 1240 : d, 3), color, x - Math.sign(x) * d / 2, y, z - Math.sign(z) * d / 2));
    }
}

// --- The window ---
function window_(group, white, dazzle) {
    const { x0, x1, y0, y1, deep } = HOLE, x = (x0 + x1) / 2, y = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0, far = W + deep;
    const view = new THREE.MeshBasicMaterial({ map: paint.garden(), fog: false }); dazzle.push(view);
    group.add(sheet(980, 735, view, x + 40, y + 10, W + 420, { rx: 0, ry: Math.PI }));
    // The reveal, the casing on the wall, the sill, two sashes with their bars
    for (const [a, b, c, d] of [[x0 - 4, y, 8, h + 16], [x1 + 4, y, 8, h + 16], [x, y1 + 4, w, 8], [x, y0 - 4, w, 8]]) white.push(put(new THREE.BoxGeometry(c, d, deep), 0xf6efdf, a, b, W + deep / 2));
    for (const [a, b, c, d] of [[x0 - 11, y, 22, h + 44], [x1 + 11, y, 22, h + 44], [x, y1 + 12, w + 60, 24]]) white.push(put(cushion(c, d, 12, 4), 0xfffaf0, a, b, W - 4));
    white.push(put(cushion(w + 74, 10, deep + 16, 4), 0xfffaf0, x, y0 - 3, W + deep / 2 - 14), put(cushion(w + 44, 16, 8, 3), 0xf6efdf, x, y0 - 15, W - 3));
    for (const s of [-1, 1]) {
        const m = x + s * w / 4; for (const e of [-1, 1]) white.push(put(cushion(9, h, 9, 3), 0xfffaf0, m + e * (w / 4 - 4.5), y, far - 6), put(cushion(w / 2, 9, 9, 3), 0xfffaf0, m, y + e * (h / 2 - 4.5), far - 6));
        white.push(put(cushion(4, h - 12, 5, 1.5), 0xfffaf0, m, y, far - 6), put(cushion(w / 2 - 12, 4, 5, 1.5), 0xfffaf0, m, y + 12, far - 6));
    }
    white.push(put(cyl(2.4, 2.4, 20, 10), 0xd9ae5a, x, y - 20, far - 13), put(cushion(5, 22, 5, 2), 0xd9ae5a, x, y - 32, far - 15));
    white.push(put(tube([[x0 - 32, y1 + 34, W - 16], [x1 + 32, y1 + 34, W - 16]], 3.2, 2, 10), 0xd9ae5a, 0, 0, 0));
    for (const e of [x0 - 34, x1 + 34]) white.push(put(new THREE.SphereGeometry(6.5, 12, 9), 0xd9ae5a, e, y1 + 34, W - 16));
}
/** Two short curtains of thin cotton, stirring in the draught: → tick(t) */
function curtains(group) {
    const nu = 26, nv = 10, geo = new THREE.BufferGeometry(), count = 2 * (nu + 1) * (nv + 1), pos = new Float32Array(count * 3), col = [], index = [], top = HOLE.y1 + 33;
    const lay = t => {
        let o = 0;
        for (const s of [-1, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
            const u = i / nu, v = j / nv, wide = 74 + 10 * v * v, edge = s < 0 ? HOLE.x0 - 24 : HOLE.x1 + 24;
            const stir = v * v * (Math.sin(t * 0.9 + u * 2.4 + s) * 5 + Math.sin(t * 1.7 + u * 5) * 2);
            pos[o++] = edge - s * u * wide + stir * 0.8 * s; pos[o++] = F + top - v * 218; pos[o++] = W - 16 + Math.sin(u * 27 + s) * (3 + 3 * v) - Math.max(0, stir + 3) * 1.3;
        }
        geo.attributes.position.needsUpdate = true;
    };
    for (const s of [-1, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const v = j / nv, k = 0.86 + 0.14 * Math.sin(i / nu * 27 + s), band = (v > 0.79 && v < 0.84) || (v > 0.88 && v < 0.96);
        col.push(...(band ? [0.86 * k, 0.5 * k, 0.42 * k] : [k, 0.985 * k, 0.94 * k]));
    }
    for (let s = 0; s < 2; s++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s * (nu + 1) * (nv + 1) + j * (nu + 1) + i, b = a + nu + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(index); lay(0); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: true })); mesh.frustumCulled = false; mesh.renderOrder = 1; group.add(mesh); // the light is behind it: it needs none
    return lay;
}
/** The window's light: its shape on the floor beyond the tub, the beam to it, dust that floats in the beam. */
function sunbeam(group) {
    const at = (u, v, k) => { const x = mix(HOLE.x0, HOLE.x1, u), y = mix(HOLE.y0, HOLE.y1, v), t = k * (y - 1.4) / SUN[1]; return [x - SUN[0] * t, F + y - SUN[1] * t, W - SUN[2] * t]; };
    const quad = (points, uvs, material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2)); g.setIndex(points.flatMap((_, i) => (i % 4 ? [] : [i, i + 1, i + 2, i, i + 2, i + 3]))); const m = new THREE.Mesh(g, material); m.renderOrder = 1; group.add(m); return m; };
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }, one = [[0, 0], [1, 0], [1, 1], [0, 1]];
    quad([at(0, 0, 1), at(1, 0, 1), at(1, 1, 1), at(0, 1, 1)], one, new THREE.MeshBasicMaterial({ map: paint.sunPatch(), color: 0x46391f, ...add }));
    const beam = new THREE.ShaderMaterial({ ...add, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vUv; void main() { float e = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x); gl_FragColor = vec4(vec3(1.0, 0.9, 0.66) * e * mix(0.10, 0.025, vUv.y), 1.0); }' });
    delete beam.fog;
    quad([0.12, 0.38, 0.62, 0.88].flatMap(v => [at(0, v, 0), at(1, v, 0), at(1, v, 1), at(0, v, 1)]), Array.from({ length: 4 }, () => one).flat(), beam);
    const rnd = stream(67), n = 70, motes = Array.from({ length: n }, () => [rnd(0.06, 0.94), rnd(0.06, 0.94), rnd(0.05, 0.96), rnd(0, TAU)]), pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff0c8, size: 2.2, transparent: true, opacity: 0.55, depthWrite: false })); dust.frustumCulled = false; dust.renderOrder = 2; group.add(dust);
    return t => { motes.forEach(([u, v, k, a], i) => { const [x, y, z] = at(u, v, k); pos[i * 3] = x + Math.sin(t * 0.21 + a) * 14; pos[i * 3 + 1] = y + Math.sin(t * 0.34 + a * 3) * 11; pos[i * 3 + 2] = z + Math.cos(t * 0.17 + a * 2) * 14; }); geo.attributes.position.needsUpdate = true; };
}

/** The door in the south wall: four panels, a brass knob, hinges. */
function door(white, metal) {
    const x = 470, z = -W + 4, C = 0xf3ead6, D = 0xe2d6bc;
    white.push(put(block(206, 552, 8), C, x, 276, z));
    for (const s of [-1, 1]) { white.push(put(cushion(18, 576, 16, 5), 0xfffaf0, x + s * 112, 288, z + 2)); for (const [y, h] of [[132, 190], [404, 230]]) { white.push(put(block(76, h, 3), D, x + s * 47, y, z + 4.5), put(cushion(58, h - 20, 7, 3), C, x + s * 47, y, z + 5)); } }
    white.push(put(cushion(252, 20, 18, 5), 0xfffaf0, x, 566, z + 2), put(block(206, 3, 26), 0xc9b48e, x, 1.6, z + 10));
    metal.push(put(cushion(22, 64, 4, 2), 0xd9ae5a, x - 86, 262, z + 7), put(cyl(5, 5, 16, 12), 0xd9ae5a, x - 86, 276, z + 14, { rx: Math.PI / 2 }), put(new THREE.SphereGeometry(12, 18, 13), 0xd9ae5a, x - 86, 276, z + 25, { sz: 0.8 }), put(cyl(3, 3, 5, 10), 0x2a2f38, x - 86, 246, z + 8, { rx: Math.PI / 2 }));
    for (const y of [90, 470]) metal.push(put(cyl(4, 4, 34, 10), 0xd9ae5a, x + 104, y, z + 9));
}

export function buildShell(group, { white, enamel, metal }) {
    const dazzle = [];
    surfaces(group); mouldings(white, enamel); window_(group, white, dazzle); door(white, metal);
    group.add(glows([{ at: [-230, 590, W - 40], w: 640, h: 500, color: 0xfff0c4, k: 0.16, ry: Math.PI }, ...LAMPS.map(at => ({ at: [612, at[1], at[2]], w: 220, h: 220, color: 0xffdf9a, k: 0.34, ry: -Math.PI / 2 })), { at: [0, H - 2, -120], w: 420, h: 420, color: 0xffe2a4, k: 0.2, rx: Math.PI / 2 }]));
    const sway = curtains(group), drift = sunbeam(group); let t = noise(3, 7) * 9;
    drift(t);
    return { dazzle, tick(s) { t += s; sway(t); drift(t); } };
}
