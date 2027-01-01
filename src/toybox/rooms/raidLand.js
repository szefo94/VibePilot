/**
 * The valley under the World Tree without its people: the ground of its three countries, the river in the gorge and what falls into it, the
 * mountains round it, the woods. The heights come from raidMap.js; raidLook.js builds the camps and the tree on them.
 *
 *   many(group, geo, look, places)   instances: [x, y, z, ry, sx, sy, sz, colour] each
 *   lump(geo, k, s)                  a shape with bumps
 *   buildLand(group, regions)        `regions`: one group per camp; what is small goes there and is drawn only from near by
 *   plant(), leafy(o)                what trees are put together with, and their material (raidTree.js has one of its own)
 *   landFrom(x, z)                   each step: the ground and the trees round the player are drawn fine, those further off coarse
 *
 * The valley is a hundred times as large as what is near the player, so everything here comes in squares and each square in two kinds: a fine
 * one and a coarse one, which costs about a quarter. Where the change comes follows the graphics level. Nothing three.js is built when this
 * module loads. What lies behind is drawn last (renderOrder), so
 * that nothing is painted twice.
 */
import { groundLevel } from '../../config.js';
import { noise, stream } from '../../world/roomKit.js';
import { quality } from '../../core/quality.js';
import { SKY, SUN, lessFog, limb, sheets, skinned, uTime, weld } from './raidKit.js';
import { GROWS } from './raidPaint.js';
import { CAMPS, GROVE, MESA_AT, PASSES, ROADS, ROOTS, VALLEY, gorge, ground, rootAt, toLine } from './raidMap.js';

const TAU = Math.PI * 2, STONE = 0x9a96a0, level = () => quality().name, pick = (high, medium, low) => ({ high, medium })[level()] ?? low;
const step = (v, a, b) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

export function many(group, geo, look, places) {
    const material = look.isMaterial ? look : new THREE.MeshLambertMaterial(look), mesh = new THREE.InstancedMesh(geo, material, places.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    places.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, col = 0xffffff], i) => { mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, group.userData.floor + y, z), q.setFromAxisAngle(Y, ry), new THREE.Vector3(sx, sy, sz))); mesh.setColorAt(i, c.set(col)); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh); return mesh;
}
export function lump(g, k, s, seed = 0) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = 1 - s / 2 + s * noise(x / k + seed, y / k + z / k * 0.8 + seed); P.setXYZ(i, x * q, y * q, z * q); } g.computeVertexNormals(); return g; }
/** What is drawn fine near by: { x, z, r, near: a mesh, far: a mesh or nothing, reach } */
let squares = [];
export function landFrom(x, z) { for (const o of squares) { const d = Math.hypot(x - o.x, z - o.z), near = d < o.reach; if (o.geo) { o.mesh.geometry = near ? o.geo[0] : o.geo[1]; o.mesh.renderOrder = 1 + d / 1e4; } else { o.near.visible = near; if (o.far) o.far.visible = !near; } } }

// --- The ground ------------------------------------------------------------------------------------------------------------------------------
/**
 * Turf, soil and rock out of one texture (raidPaint.js ground), mixed by what each point knows: aLand = way to the nearest road, turf, rock, field.
 * Steep places are rock, painted from the side. `snow`: the mountains have some.
 */
function soil(snow = false) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }), rich = quality().detail;
    m.onBeforeCompile = s => {
        s.uniforms.uSoil = { value: sheets.ground() }; s.uniforms.uFloor = { value: groundLevel };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLand; varying vec4 vLand; varying vec3 vAt, vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = aLand; vAt = position; vUp = normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uSoil; uniform float uFloor; varying vec4 vLand; varying vec3 vAt, vUp;\n${rich ? '#define RICH\n#define RUTS 0.2' : '#define RUTS 0.0'}\n${quality().shadows ? '#define RELIEF' : ''}\n${snow ? '#define SNOW' : ''}`)
            .replace('#include <color_fragment>', /* glsl */`
                vec3 n0 = normalize(vUp), close = texture2D(uSoil, vAt.xz / 104.0).rgb; float away = length(cameraPosition - vAt), steep = smoothstep(0.86, 0.66, n0.y + (close.g - 0.55) * 0.16);
                vec2 wall = vec2(abs(n0.x) > abs(n0.z) ? vAt.z : vAt.x, vAt.y) / vec2(210.0, 130.0); float rock = 0.6; bool bare = steep > 0.01;
                #ifdef SNOW
                    bare = true;
                #endif
                if (bare) rock = texture2D(uSoil, wall).b;
                #ifdef RICH
                    vec3 broad = texture2D(uSoil, vAt.zx / 577.0 + 0.37).rgb; close = mix(close * (0.5 + broad.grr), broad * 1.05, smoothstep(300.0, 1500.0, away) * 0.7); if (bare) rock *= 0.62 + 0.7 * texture2D(uSoil, wall * 0.29 + 0.13).b;
                #endif
                #ifdef RELIEF
                    if (away < 300.0) { float k = 1.0 - away / 300.0; vec3 by = texture2D(uSoil, (vAt.xz + vec2(-0.9, 0.9)) / 104.0).rgb; close.g += k * 1.5 * (close.g - by.g); close.r += k * 0.9 * (close.r - by.r); if (bare) rock += k * 1.3 * (rock - texture2D(uSoil, wall + vec2(-0.004, 0.009)).b * 1.04); }
                #endif
                vec3 tone = vColor.rgb; float turf = vLand.y, road = vLand.x * 60.0 + (close.g - 0.55) * 14.0;
                if (vLand.w > 0.02) { // ploughed and mown fields, a strip each
                    float u = floor((vAt.x + 0.3 * vAt.z) / 190.0), v = floor((vAt.z - 0.2 * vAt.x) / 230.0), k = mod(abs(u * 7.0 + v * 13.0), 5.0); vec2 e = abs(fract(vec2((vAt.x + 0.3 * vAt.z) / 190.0, (vAt.z - 0.2 * vAt.x) / 230.0)) - 0.5);
                    if (k < 2.0) { float in1 = vLand.w * smoothstep(0.49, 0.46, max(e.x, e.y)), w = mod(v, 2.0) < 0.5 ? vAt.x * 0.2 + vAt.z : vAt.x + vAt.z * 0.2, row = 0.5 + 0.5 * sin(w / 2.6); row = mix(row, 0.5, smoothstep(500.0, 1100.0, away)); tone = mix(tone, k < 0.5 ? vec3(0.80, 0.64, 0.33) : vec3(0.47, 0.35, 0.22), in1); tone *= mix(1.0, 0.62 + 0.62 * row, in1); turf = mix(turf, k < 0.5 ? 0.6 : 0.0, in1); }
                    else if (k > 3.5) tone = mix(tone, vec3(0.47, 0.52, 0.25), vLand.w * 0.7 * smoothstep(0.49, 0.46, max(e.x, e.y)));
                }
                vec3 land = tone * mix(close.g * 1.5, close.r * 1.9, turf);
                float way = smoothstep(31.0, 21.0, road) * (1.0 - steep); // the roads, with two ruts worn in them
                land = mix(land, vec3(0.74, 0.60, 0.43) * (0.55 + 0.75 * close.g) * (1.0 - RUTS * smoothstep(3.4, 0.6, abs(road - 10.0)) * smoothstep(520.0, 200.0, away)), way);
                vec3 stone = mix(tone * 0.5 + vec3(0.17, 0.165, 0.19), vec3(0.72, 0.46, 0.32), vLand.z) * (0.34 + rock * 1.15);
                stone *= mix(1.0, 0.72 + 0.5 * smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(vAt.y / 5.2 + rock * 2.4 + 2.0 * sin(vAt.x * 0.013) + 2.0 * sin(vAt.z * 0.017))), vLand.z * smoothstep(210.0, 110.0, vAt.y - uFloor)); // layers in the walls of the gorge
                #ifdef SNOW
                    float lies = smoothstep(455.0, 560.0, vAt.y + (rock - 0.5) * 170.0 + n0.y * 60.0) * smoothstep(0.3, 0.62, n0.y + (rock - 0.5) * 0.5); steep = max(steep, smoothstep(190.0, 330.0, vAt.y + close.r * 120.0)); land = mix(land, stone, steep); land = mix(land, vec3(0.74, 0.79, 0.92), lies); steep = 0.0;
                #endif
                diffuseColor.rgb = mix(land, stone, steep);`);
    };
    m.customProgramCacheKey = () => `raid-soil${snow}${level()}`; return m;
}
const col = n => new THREE.Color(n);
/** One square of ground as two meshes over the same points, and a skirt that hides what the two kinds leave open between them. */
function square(x0, z0, w, d, nu, nv, at) {
    const U = nu + 3, count = U * (nv + 3), P = new Float32Array(count * 3), N = new Int8Array(count * 4), C = new Uint8Array(count * 4), L = new Uint8Array(count * 4), lists = [[], []];
    for (let j = 0, o = 0; j < nv + 3; j++) for (let i = 0; i < U; i++, o++) { const a = Math.max(0, Math.min(nu, i - 1)), b = Math.max(0, Math.min(nv, j - 1)), q = at(x0 + w * a / nu, z0 + d * b / nv), edge = a !== i - 1 || b !== j - 1; P.set([q.x, q.y - (edge ? 26 : 0), q.z], o * 3); N.set([q.nx * 127, q.ny * 127, q.nz * 127], o * 4); C.set([q.c.r * 255, q.c.g * 255, q.c.b * 255, 255].map(v => Math.max(0, Math.min(255, v))), o * 4); L.set(q.land.map(v => Math.max(0, Math.min(255, v * 255))), o * 4); }
    for (const [k, out] of lists.entries()) { const m = k + 1, lineOf = count => [0, ...Array.from({ length: count / m + 1 }, (_, i) => i * m + 1), count + 2], us = lineOf(nu), vs = lineOf(nv); for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) { const a = vs[j] * U + us[i], b = vs[j] * U + us[i + 1], c = vs[j + 1] * U + us[i], e = vs[j + 1] * U + us[i + 1]; if ((i + j) % 2) out.push(a, c, b, b, c, e); else out.push(a, c, e, a, e, b); } }
    const shared = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), color: new THREE.BufferAttribute(C, 4, true), aLand: new THREE.BufferAttribute(L, 4, true) };
    return lists.map(index => { const g = new THREE.BufferGeometry(); for (const k in shared) g.setAttribute(k, shared[k]); g.setIndex(index); g.computeBoundingSphere(); return g; });
}
function land(group) {
    const F = group.userData.floor, dry = col(0xa8894c), moss = col(0x86924c), red = col(0xa86c4a), rust = col(0xb0703a), green = col(0x569058), deep = col(0x3b7a6c), skin = soil();
    const at = (x, z) => {
        const y = ground(x, z), e = 9, gx = (ground(x - e, z) - ground(x + e, z)) / (2 * e), gz = (ground(x, z - e) - ground(x, z + e)) / (2 * e), l = Math.hypot(gx, 1, gz), tin = step(z, 1000, 1500), grove = step(-z, 900, 1400), mid = (1 - tin) * (1 - grove), n = noise(x / 46 + 9, z / 46 + 30), c = new THREE.Color(), bed = gorge(x, z);
        c.copy(dry).lerp(moss, 0.75 * noise(x / 170, z / 170 + 7)).lerp(rust, tin * 0.6 * step(noise(x / 90 + 60, z / 90 + 20), 0.45, 0.8)).lerp(red, 0.85 * mid * step(noise(x / 120 + 3, z / 120 + 11), 0.2, 0.75)).lerp(green, grove).lerp(deep, grove * 0.8 * noise(x / 150 + 20, z / 150)).multiplyScalar(0.84 + 0.32 * n);
        if (bed > 0.9) c.multiplyScalar(0.72);
        const court = CAMPS.some((o, i) => i < 2 && Math.hypot(x - o.at[0], z - o.at[1]) < o.r * 0.9), turf = (0.35 + 0.65 * step(noise(x / 75 + 31, z / 75 + 4), 0.25, 0.6)) * (1 - 0.55 * mid) * (court ? 0.3 : 1) * (1 - bed * 0.8);
        return { x, y: F + y, z, nx: gx / l, ny: 1 / l, nz: gz / l, c, land: [toLine(ROADS, x, z) / 60, turf + grove * (1 - turf) * 0.8, mid, tin * step(790 - Math.abs(x), 0, 40) * step(Math.hypot(x - CAMPS[0].at[0], z - CAMPS[0].at[1]), 440, 470)] };
    };
    const [cols, rows, cell] = pick([4, 12, 14], [4, 10, 17], [3, 8, 22]), w = 2180 / cols, d = 2 * VALLEY.z / rows, even = v => Math.round(v / 2) * 2, reach = pick(520, 420, 300) + w / 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x0 = -1090 + i * w, z0 = -VALLEY.z + j * d, geo = square(x0, z0, w, d, even(w / cell), even(d / cell), at), mesh = new THREE.Mesh(geo[1], skin); mesh.receiveShadow = true; group.add(mesh); squares.push({ x: x0 + w / 2, z: z0 + d / 2, reach, geo, mesh }); }
}
/** Two ranges along the valley, closed at both ends: a loop round it, rising outwards to ridges. */
function mountains(group) {
    const F = group.userData.floor, [arcs, nu, nv] = pick([14, 36, 18], [12, 32, 14], [8, 30, 9]), low = col(0x5c6e50), dark = col(0x50586c), skin = soil(true);
    const base = a => { const s = Math.sin(a), k = Math.cos(a), r = (Math.abs(s) ** 6 + Math.abs(k) ** 6) ** (-1 / 6); return [s * r * 1040, k * r * 3120, s, k]; }, ridge = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);
    const place = (a, v) => { const [x, z, s, k] = base(a), d = 1300 * v, X = x + s * d, Z = z + k * d, tall = 430 + 300 * step(-z, 1500, 3000); return [X, v ? 210 + v * tall * (0.24 + 0.75 * noise(x / 330 + 40, z / 330 + v * 3) + 0.62 * ridge(X / 420 + 9, Z / 420) ** 2 + 0.26 * ridge(X / 150 + 3, Z / 150 + 8)) - 240 * (1 - step(v, 0, 0.15)) : -120, Z]; };
    const at = (a, v) => { const [x, y, z] = place(a, v), e = 0.006, p = place(a + e, v), q = place(a - e, v), f = place(a, Math.min(1, v + 0.02)), g = place(a, Math.max(0.001, v - 0.02)), A = new THREE.Vector3(p[0] - q[0], p[1] - q[1], p[2] - q[2]), N = new THREE.Vector3(f[0] - g[0], f[1] - g[1], f[2] - g[2]).cross(A).normalize(); if (N.y < 0) N.negate(); return { x, y: F + y, z, nx: N.x, ny: N.y, nz: N.z, c: new THREE.Color().copy(low).lerp(dark, step(y, 120, 330)).multiplyScalar(0.8 + 0.4 * noise(a * 90, v * 30)), land: [1, 0.8, 0, 0] }; };
    for (let i = 0; i < arcs; i++) { const [geo, coarse] = square(i / arcs * TAU, 0, TAU / arcs, 1, nu, even2(nv), at); coarse.dispose(); const mesh = new THREE.Mesh(geo, skin); mesh.renderOrder = 3; group.add(mesh); }
}
const even2 = v => Math.round(v / 2) * 2;

// --- Water ------------------------------------------------------------------------------------------------------------------------------------------
const flowing = (glsl, more = {}) => { const m = new THREE.MeshBasicMaterial({ transparent: true, ...more }); m.onBeforeCompile = s => { s.uniforms.uTime = uTime; s.uniforms.uSoil = { value: sheets.ground() }; s.uniforms.uFall = { value: sheets.fall() }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDeep; varying float vDeep; varying vec3 vAt; varying vec2 vSoft;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeep = aDeep; vAt = position; vSoft = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSoil, uFall; uniform float uTime; varying float vDeep; varying vec3 vAt; varying vec2 vSoft;').replace('#include <color_fragment>', glsl); }; m.customProgramCacheKey = () => `raid-water${glsl.length}`; return m; };
function water(group) {
    const F = group.userData.floor, [mx, mz] = MESA_AT, cell = pick(20, 25, 38), nu = Math.round(900 / cell), nv = Math.round(1900 / cell), P = [], U = [], D = [], I = [], W = 17;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = mx - 450 + 900 * i / nu, z = mz - 950 + 1900 * j / nv; P.push(x, F + W, z); U.push(0, 0); D.push(W - ground(x, z)); if (i < nu && j < nv) { const a = j * (nu + 1) + i; I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } }
    const geo = (p, u, d, index) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aDeep', new THREE.Float32BufferAttribute(d, 1)); g.setIndex(index); g.computeBoundingSphere(); return g; };
    const some = []; for (let k = 0; k < I.length; k += 3) if (Math.max(D[I[k]], D[I[k + 1]], D[I[k + 2]]) > -3) some.push(I[k], I[k + 1], I[k + 2]);
    const river = new THREE.Mesh(geo(P, U, D, some), flowing(/* glsl */`
        vec2 mid = vAt.xz - vec2(${mx.toFixed(1)}, ${mz.toFixed(1)}), run = length(mid) < 400.0 ? normalize(vec2(-mid.y, mid.x)) : vec2(0.0, sign(mid.y)); // round the table, then out along the arms
        float a = texture2D(uSoil, vAt.xz / 150.0 - run * uTime * 0.05).g, b = texture2D(uSoil, vAt.zx / 97.0 + 0.4 - run.yx * uTime * 0.085).g, h = a + b - 1.1;
        vec3 to = normalize(cameraPosition - vAt), up = normalize(vec3((a - 0.57) * 0.55, 1.0, (b - 0.57) * 0.55)), dir = reflect(-to, up); float f = 0.1 + 0.9 * pow(1.0 - max(dot(to, up), 0.0), 3.0);
        diffuseColor.rgb = mix(mix(vec3(0.20, 0.42, 0.40), vec3(0.05, 0.21, 0.27), smoothstep(0.0, 7.0, vDeep)), ${SKY}, f * 0.8) + vec3(1.0, 0.78, 0.5) * 1.2 * pow(max(dot(dir, ${SUN}), 0.0), 60.0);
        float foam = smoothstep(2.6, 0.2, vDeep + h * 3.0) + 0.5 * smoothstep(0.42, 0.62, h); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.90, 0.92), min(0.8, foam)); diffuseColor.a = smoothstep(-1.2, 1.4, vDeep) * 0.95;`, { depthWrite: false }));
    group.add(river);
    // Where a stream falls over the rim into the gorge: a sheet that widens, white at its foot
    const p = [], u = [], d = [], index = [], mist = [];
    for (const [a, w] of [[-0.95, 34], [2.35, 40], [0.95, 26]]) { const s = Math.sin(a), c = Math.cos(a), rows = 14, from = p.length / 3; for (let j = 0; j <= rows; j++) { const k = j / rows, out = 347 - 46 * Math.sqrt(k), y = 113 - 100 * k * k, half = w * (0.42 + 0.22 * k); for (let i = 0; i <= 6; i++) { const q = i / 3 - 1, bow = 7 * (1 - q * q) * (0.3 + k); p.push(mx + s * (out - bow) + c * q * half, F + y, mz + c * (out - bow) - s * q * half); u.push(i / 6, k); d.push(k); if (i < 6 && j < rows) { const o = from + j * 7 + i; index.push(o, o + 7, o + 1, o + 1, o + 7, o + 8); } } } mist.push([mx + s * 300, mz + c * 300, w]); }
    group.add(new THREE.Mesh(geo(p, u, d, index), flowing(/* glsl */`
        float a = texture2D(uFall, vec2(vSoft.x * 0.9, vSoft.y * 0.7 - uTime * 0.55)).r, b = texture2D(uFall, vec2(vSoft.x * 1.7 + 0.3, vSoft.y * 1.1 - uTime * 0.8)).r, side = 1.0 - abs(vSoft.x * 2.0 - 1.0), w = a * 0.7 + b * 0.6;
        diffuseColor.rgb = mix(vec3(0.34, 0.62, 0.70), vec3(0.93, 0.97, 1.0), smoothstep(0.25, 0.75, w + vDeep * 0.35)); diffuseColor.a = smoothstep(0.0, 0.3, side + w * 0.5 - 0.22) * (0.72 + 0.28 * w);`, { side: THREE.DoubleSide, depthWrite: false })));
    const spray = new THREE.Mesh(geo(mist.flatMap(([x, z, w]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [x + i * w * 1.5, F + W + 1.4, z + j * w * 1.5])), mist.flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1]), mist.flatMap(() => [0, 0, 0, 0]), mist.flatMap((_, k) => [0, 2, 1, 0, 3, 2].map(i => i + k * 4))), flowing('float q = length(vSoft - 0.5) * 2.0, t = texture2D(uSoil, vAt.xz / 60.0 + uTime * vec2(0.13, -0.1)).g, ring = 0.5 + 0.5 * sin(q * 22.0 - uTime * 5.0 + t * 3.0); diffuseColor = vec4(0.9, 0.96, 1.0, smoothstep(1.0, 0.1, q) * (0.35 + 0.5 * t + 0.25 * ring));', { depthWrite: false }));
    group.add(spray);
}

// --- What grows ------------------------------------------------------------------------------------------------------------------------------------------
/** Cards, stems and masses of leaves as one geometry. Its colour's alpha: how much of an instance's own colour it takes. */
export function plant() {
    const P = [], N = [], U = [], C = [], rect = (name, u, v) => { const [x, y, w, h] = GROWS[name]; return [(x + 3 + u * (w - 6)) / 1024, 1 - (y + 3 + (1 - v) * (h - 6)) / 1024]; };
    const _a = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
    const self = {
        /** A card w × h at (x, y, z), lit as if it faced `out`. `foot`: it stands on its point. */
        card(name, x, y, z, w, h, turn, out, v, tint = 1, foot = 0) { _q.setFromEuler(_e.set(...turn, 'YXZ')); _n.set(...out).normalize(); for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { _a.set((i - 0.5) * w, (j - (foot ? 0 : 0.5)) * h, 0).applyQuaternion(_q); P.push(x + _a.x, y + _a.y, z + _a.z); N.push(_n.x, _n.y, _n.z); U.push(...rect(name, i, j)); const q = foot ? v * (0.5 + 0.6 * j) : v; C.push(q, q, q, tint); } },
        /** A limb in bark, or a mass of leaves, a piece of the picture to each of its faces; light(y) → how bright. */
        solid(name, g, color, light, tint) { const o = g.index ? g.toNonIndexed() : g, p = o.attributes.position, n = o.attributes.normal, uv = o.attributes.uv, c = new THREE.Color(color); for (let i = 0; i < p.count; i++) { const v = light(p.getY(i)), k = Math.floor(i / 3) * 0.37 % 0.5; P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(...(tint ? rect(name, [0, 1, 0.5][i % 3], k + [0, 0, 0.5][i % 3]) : rect(name, uv.getY(i), uv.getX(i)))); C.push(c.r * v, c.g * v, c.b * v, tint); } },
        /** A ball of n cards round (x, y, z). */
        crown(name, r, x, y, z, sx, sy, sz, n, size, deep) { for (let i = 0; i < n; i++) { const b = Math.acos(1 - 1.72 * (i + 0.5) / n), a = i * 2.39996, q = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], k = r(0.72, 1); self.card(name, x + q[0] * sx * k, y + q[1] * sy * k, z + q[2] * sz * k, size * r(0.8, 1.2), size * r(0.8, 1.2), [r(-0.9, 0.9), r(0, TAU), r(0, TAU)], [q[0], q[1] + 0.35, q[2]], deep + (1.12 - deep) * (0.5 + 0.5 * q[1])); } },
        done() { const g = new THREE.BufferGeometry(), eight = (a, k) => Uint8Array.from(a, v => Math.max(0, Math.min(255, v * k))); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from({ length: N.length / 3 * 4 }, (_, i) => (i % 4 < 3 ? N[(i >> 2) * 3 + i % 4] * 127 : 0)), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(eight(C, 255), 4, true)); g.computeBoundingSphere(); return g; },
    };
    return self;
}
/** Leaves, stems and grass: one material for all of them. They give with the wind, the more the higher up. */
export function leafy({ glow = '', fog = 1, ...look } = {}) {
    const m = new THREE.MeshLambertMaterial({ map: sheets.growth(), alphaTest: 0.42, vertexColors: true, side: THREE.DoubleSide, ...look });
    m.onBeforeCompile = s => {
        s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
            .replace('#include <color_vertex>', 'vColor = vec4(color.rgb, 1.0);\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb *= mix(vec3(1.0), instanceColor.xyz, color.a);\n#endif')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 foot = instanceMatrix[3].xyz; float gust = sin(uTime * 1.2 + foot.x * 0.011 + foot.z * 0.008) + 0.45 * sin(uTime * 2.9 + foot.x * 0.05 + position.y * 0.1); transformed.x += gust * (position.y < 2.0 ? position.y * 0.09 : position.y * 0.016); transformed.z += color.a * sin(uTime * 3.3 + position.x * 0.7 + foot.z) * (position.y < 2.0 ? 0.0 : 0.35);\n#endif');
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); // (lit as the crown, not as the card)
        if (glow) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * ${glow};\n#include <opaque_fragment>`);
        if (fog < 1) lessFog(s, fog);
    };
    m.customProgramCacheKey = () => `raid-leaf${glow}${fog}`; return m;
}
/** The three trees of the valley, each fine and coarse, their foot at 0; then what grows at their feet. */
function plants() {
    const share = pick(1, 0.7, 0.45), SIX = pick(7, 6, 5), OAK = 0x9a7a60, r = stream(23), out = {};
    const blob = (sx, sy, sz, x, y, z, k, seed) => lump(new THREE.IcosahedronGeometry(1, k), 0.7, 0.3, seed).scale(sx, sy, sz).translate(x, y, z), fine = pick(1, 1, 0);
    const tree = (stems, balls, cards, size, far) => [0, 1].map(k => {
        const g = plant(); for (const [i, [pts, radii]] of (k ? stems.slice(0, 1) : stems).entries()) g.solid('stem', limb(pts, radii, k ? 2 : pts.length + 1, k ? 3 : i ? 4 : SIX), OAK, y => 0.7 + 0.005 * y, 0);
        balls.forEach(([x, y, z, sx, sy, sz], i) => { const q = k ? 0.94 : 0.78; g.solid('mass', blob(sx * q, sy * q, sz * q, x, y, z, i ? 0 : fine, i * 3), 0xffffff, v => 0.5 + 0.55 * Math.max(0, Math.min(1, (v - y + sy) / (2 * sy))), 1); g.crown('leaf', r, x, y, z, sx * 0.88, sy * 0.88, sz * 0.88, k ? Math.ceil(far * pick(1, 0.8, 0.5)) : Math.round(share * cards * sx * Math.max(sy, 14) / 660), k ? size * 1.5 : size * 1.12 / Math.sqrt(share), 0.55); });
        return g.done();
    });
    out.round = tree([[[[0, -4, 0], [1, 16, 0], [-1, 34, 1], [2, 54, 0]], [4.6, 3, 2.4, 1.2]], [[[0, 22, 0], [8, 31, 4], [15, 42, 8]], [2, 1.5, 0.8]], [[[0, 26, 0], [-8, 34, -3], [-14, 43, -7]], [2, 1.4, 0.8]]], [[0, 53, 0, 23, 23, 23], [13, 40, 8, 15, 14, 15], [-13, 42, -7, 15, 13, 15]], 38, 20, 5);
    out.flat = tree([[[[0, -4, 0], [3, 20, 1], [-1, 42, 0], [0, 62, 0]], [4, 2.6, 2.2, 1.4]], [[[-1, 38, 0], [9, 50, 3], [19, 61, 6]], [1.9, 1.3, 0.8]], [[[0, 34, 0], [-9, 48, -4], [-20, 60, -7]], [1.9, 1.3, 0.8]]], [[0, 64, 0, 33, 8, 33], [9, 73, 2, 20, 7, 20]], 64, 19, 7);
    out.fir = [0, 1].map(k => {
        const g = plant(), tiers = [[11, 20, 21], [25, 16.5, 20], [38, 13, 19], [51, 9, 21]]; g.solid('stem', limb([[0, -4, 0], [0, 30, 0], [0, 60, 0]], [3.6, 2.4, 0.9], 3, k ? 3 : SIX), OAK, () => 0.75, 0);
        tiers.forEach(([y, w, h], i) => { g.solid('mass', new THREE.ConeGeometry(w * (k ? 1 : 0.84), h, k ? 6 : SIX + 1, 1, true).rotateY(i).translate(0, y + h / 2, 0), 0xffffff, v => 0.46 + 0.6 * Math.max(0, Math.min(1, (v - y) / h)), 1); const m = k ? 0 : Math.round(share * (11 - i * 1.6)); for (let j = 0; j < m; j++) { const a = j / m * TAU + i * 0.6, q = w * 0.72; g.card('fir', Math.sin(a) * q, y + 4.5, Math.cos(a) * q, w * 1.18, w * 1.3, [-1.02, a, r(-0.3, 0.3)], [Math.sin(a), 0.9, Math.cos(a)], r(0.84, 1.1)); } });
        return g.done();
    });
    const tuft = (name, n, w, v) => { const g = plant(); for (let i = 0; i < n; i++) { const a = i * Math.PI / n + 0.3; g.card(name, 0, 0, 0, w, 1, [0, a, 0], [Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3], v, 1, 1); } return g.done(); };
    out.grass = tuft('grass', quality().detail ? 3 : 2, 1.7, 0.95); out.bloom = tuft('bloom', 2, 1.8, 1); return out;
}
/** Is there room for something that grows at (x, z)? */
const open = (x, z, off = 60) => toLine(ROADS, x, z) > off && CAMPS.every(({ at, r }) => Math.hypot(x - at[0], z - at[1]) > r + off) && !gorge(x, z) && PASSES.every(q => Math.hypot(x, z - q.z) > 420) && !GROVE.mushrooms.some(([a, b, r]) => Math.hypot(x - a, z - b) < r * 2.4) && !ROOTS.some(o => { for (let k = 0; k < 9; k++) { const [a, , b, r] = rootAt(o, k / 8); if (Math.hypot(x - a, z - b) < r + 30) return true; } return false; });
/** Instances by squares of the valley, fine near by; without a coarse kind they are not drawn further off at all. */
function grow(group, kinds, skin, places, { cell = pick(460, 640, 1000), reach, shadow = false } = {}) {
    const parts = new Map(); for (const o of places) { const key = `${Math.round(o[0] / cell)} ${Math.round(o[2] / cell)}`; if (!parts.has(key)) parts.set(key, []); parts.get(key).push(o); }
    for (const list of parts.values()) {
        const x = list.reduce((s, o) => s + o[0], 0) / list.length, z = list.reduce((s, o) => s + o[2], 0) / list.length, [near, far] = kinds.map((g, k) => { const m = many(group, g, skin, list); m.castShadow = shadow && !k; m.receiveShadow = !k; m.boundingSphere.radius += 20; return m; });
        if (reach) squares.push({ x, z, reach: reach + cell * 0.35, near, far });
    }
}
function woods(group, regions) {
    const r = stream(44), kinds = plants(), skin = leafy(), reach = pick(460, 360, 200), all = { reach, shadow: true };
    const spots = (n, z0, z1, off, clump = 0) => { const out = []; for (let i = 0; i < n * 9 && out.length < n; i++) { const x = r(-930, 930), z = r(z0, z1); if (open(x, z, off) && noise(x / 160 + 60, z / 160 + 20) > clump && Math.abs(x) + 60 * Math.sin(z / 90) < 900) out.push([x, z]); } return out; };
    // Autumn: round crowns in rust and gold. The gorge: tall stems, each with a flat green roof. Under the tree: blue firs
    const wood = (n, z0, z1, off, k0, k1, tones, kind, wide = 1) => grow(group, kind, skin, spots(n, z0, z1, off, 0.4).map(([x, z], i) => { const k = r(k0, k1); return [x, ground(x, z), z, r(0, TAU), k * wide, k, k * wide, tones[i % tones.length]]; }).filter((_, i) => quality().detail || i % 5 > 1), all); // (on "low" three of five)
    wood(320, 1300, 3000, 80, 0.6, 1.25, [0xd87434, 0xe8ac3c, 0xb85a38, 0xc89848, 0xeac850], kinds.round); wood(240, -880, 940, 60, 0.65, 1.35, [0x86b258, 0xa4bc5c, 0x6ca066], kinds.flat); wood(240, -3000, -1300, 70, 0.9, 2, [0x5f9088, 0x6aa890, 0x58808e], kinds.fir, 1.05);
    const stone = weld({ stone: [{ geo: lump(new THREE.IcosahedronGeometry(1, quality().detail ? 2 : 1), 0.7, 0.42, 4), color: 0xffffff, t: {} }] }, { shade: 0.7, scale: 0.02 }), rock = skinned();
    regions.forEach((g, i) => {
        const [z0, z1, tones, h, bloom] = [[1200, 3000, [0xd8b868, 0xc8a050, 0xb8a860], 9, [0xe89a5a, 0xf0e0a0]], [-900, 940, [0xa8b85c, 0xc0b460, 0x8aa850], 10, [0xf0a060, 0xf0d870, 0xffffff]], [-3000, -1200, [0x7ac094, 0x66b09a, 0x90cc8c], 12, [0xe8b0f0, 0x9ad0ff, 0xfff0a0, 0xffffff]]][i];
        grow(g, [stone], rock, spots(120, z0, z1, 34).map(([x, z], n) => { const k = r(3, 15); return [x, ground(x, z) + k * 0.2, z, r(0, TAU), k, k * r(0.5, 1), k, i === 1 ? [0xc08a66, 0xa87656][n % 2] : [STONE, 0x827e8c][n % 2]]; }), { cell: 1500 });
        const few = pick(2600, 1500, 420), q = few < 500 ? 1.5 : 1, list = [], flowers = []; for (let k = 0; k < few * 4 && list.length < few; k++) { const x = r(-780, 780), z = r(z0, z1); if (toLine(ROADS, x, z) < 36 || gorge(x, z) > 0.1 || CAMPS.some(o => Math.hypot(x - o.at[0], z - o.at[1]) < o.r * (o.id === 'grove' ? 0.35 : 1.04)) || noise(x / 75 + 31, z / 75 + 4) < 0.3) continue; const s = r(h * 0.9, h * 1.9) * q; if (k % 9 === 4) flowers.push([x, ground(x, z) - 0.8, z, r(0, TAU), s, s * 1.1, s, bloom[k % bloom.length]]); else list.push([x, ground(x, z) - 0.8, z, r(0, TAU), s, s, s, tones[k % 3]]); }
        const small = { cell: pick(420, 480, 700), reach: pick(360, 300, 160) }; grow(g, [kinds.grass], skin, list, small); if (quality().detail) grow(g, [kinds.bloom], skin, flowers, small);
    });
}
export function buildLand(group, regions) { squares = []; land(group); mountains(group); water(group); woods(group, regions); }
