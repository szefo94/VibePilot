/**
 * The stream after the storm: a meadow in the sun that has just come back, everything still wet, a rainbow over it. What moves in
 * the mission is in streamModels.js, the course of the stream and all heights in streamMap.js.
 *
 *   buildStream   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   WATERS        the water's surface: { mesh, refresh(tide), tick(s, tide) }. It is drawn along the stream: streaks run down it as fast as
 *                 the current runs, white where the bed drops, foam round the stones and at the banks
 *   groundAt(x, z)  the height of the ground over the floor, from a table: what shots end in
 *
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { ball, canvasTexture, cushion, cyl, inside, noise, put, stream as random, surface, tube } from '../../world/roomKit.js';
import { DAM_S, GATE_S, ROCKS, SAMPLES, STREAM, STREAM_MAP, at, find, levelAt, restLevel, speedAt, wayAt, widthAt } from './streamMap.js';

const F = groundLevel, TAU = Math.PI * 2, WOOD = 0x9a6b42, DARK_WOOD = 0x6f4c30, STONE = [0x8b8e88, 0x9b968a, 0x777d78, 0xa39c8c];
const ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// --- The ground: a table CELL apart over the room, rougher hills beyond it ---
const CELL = 14, X0 = -1176, Z0 = -1372, NX = 169, NZ = 182;
let table = null;
function height(x, z) {
    const q = find(x, z), { e } = q;
    // The level of the banks: every reach counts, the nearest by far the most
    let sum = 0, all = 0;
    for (let i = 0; i < SAMPLES.x.length; i += 6) { const d = Math.max(60, Math.hypot(x - SAMPLES.x[i], z - SAMPLES.z[i])), k = d ** -5; sum += restLevel(SAMPLES.s[i]) * k; all += k; }
    const own = restLevel(q.s), base = own + (sum / all - own) * ramp(20, 160, e);
    if (e < 0) return own - 3 - 34 * ramp(0, 46, -e) + 5 * noise(x / 26, z / 26); // the bed
    const out = Math.max(0, Math.abs(x) - 1080, Math.abs(z + 100) - 1210);
    return base - 3 + 13 * ramp(0, 16, e) + 9 * ramp(20, 120, e) * noise(x / 95 + 4, z / 95) + 5 * noise(x / 30, z / 30) * ramp(10, 40, e) + 190 * ramp(60, 1900, out) * (0.35 + noise(x / 420, z / 420));
}
const heights = () => (table ??= Float32Array.from({ length: NX * NZ }, (_, i) => height(X0 + (i % NX) * CELL, Z0 + Math.floor(i / NX) * CELL)));
export function groundAt(x, z) {
    const t = heights(), a = Math.max(0, Math.min(NX - 1.001, (x - X0) / CELL)), b = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / CELL)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * NX + i;
    return (t[k] * (1 - u) + t[k + 1] * u) * (1 - v) + (t[k + NX] * (1 - u) + t[k + NX + 1] * u) * v;
}

function land(group) {
    const beyond = [24, 40, 70, 110, 170, 260, 380, 560, 700], line = (from, n) => { const mid = Array.from({ length: n }, (_, i) => from + i * CELL), lo = [], hi = []; let a = from, b = mid.at(-1); for (const d of beyond) { a -= d; b += d; lo.unshift(a); hi.push(b); } return [...lo, ...mid, ...hi]; };
    const xs = line(X0, NX), zs = line(Z0, NZ), out = beyond.length, n = xs.length, t = heights(), P = [], C = [], U = [], I = [], c = new THREE.Color(), d = new THREE.Color();
    zs.forEach((z, j) => xs.forEach((x, i) => {
        const inner = i >= out && i < out + NX && j >= out && j < out + NZ, y = inner ? t[(j - out) * NX + i - out] : height(x, z), q = find(x, z), wet = q.e < 0;
        P.push(x, F + y, z); U.push(x / 150, z / 150); const m = noise(x / 110 + 3, z / 110), f = noise(x / 34, z / 34);
        if (wet) c.set(0x8f7f58).lerp(d.set(0x5f6b4a), ramp(8, 60, -q.e)).lerp(d.set(0xb9a679), f * 0.4);
        else { c.set(0x5c7c36).lerp(d.set(0x7c9345), m).lerp(d.set(0x44692e), f * 0.55); if (q.e < 26) c.lerp(d.set(0x67513a), (1 - ramp(5, 26, q.e)) * 0.9); } // mud along the edge, washed bare by the storm
        C.push(c.r, c.g, c.b);
        if (i < n - 1 && j < zs.length - 1) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const grain = canvasTexture(256, 256, (ctx, w, h) => { const r = random(9); ctx.fillStyle = '#f2f2ec'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 6500; i++) { ctx.strokeStyle = `rgba(${r() > 0.5 ? '255,255,235' : '40,60,20'},${r(0.06, 0.24)})`; const x = r(0, w), y = r(0, h); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r(-3, 3), y - r(2, 7)); ctx.stroke(); } }, [1, 1]);
    const mesh = new THREE.Mesh(g, Object.assign(surface(grain, 0.92), { vertexColors: true })); mesh.receiveShadow = true; group.add(mesh);
}

// --- The water ---
export const WATERS = { mesh: null, refresh() {}, tick() {} };
const WET = 13;
function water(group) {
    const P = [], A = [], B = [], I = [], ids = new Map(), where = [], q = {};
    for (let j = 0; j * WET < 2560; j++) for (let i = 0; i * WET < 2370; i++) {
        const x = X0 + i * WET, z = Z0 + j * WET; find(x, z, q); if (q.e > 24) continue;
        ids.set(j * 1000 + i, where.length); where.push({ x, z, s: q.s, e: q.e }); P.push(x, 0, z);
        let foam = 0; for (const o of ROCKS) { const dx = x - o.x, dz = z - o.z, l = dx * q.tx + dz * q.tz, c = Math.abs(dx * q.tz - dz * q.tx); if (Math.abs(l) > 130 || c > 60) continue; foam = Math.max(foam, 1.1 - Math.max(0, Math.hypot(dx, dz) - o.r) / 15, l > 0 ? (1 - l / 120) * (1 - Math.abs(c - o.r * 0.9 - l * 0.12) / 13) : 0); }
        A.push(q.s, q.c, 0, 0); B.push(Math.max(foam, 0.75 * (1 - Math.max(0, -q.e - 2) / 13)), 0, -q.e); // along, across, speed, slope · foam, rush, depth
    }
    for (const [key, a] of ids) { const b = ids.get(key + 1), c = ids.get(key + 1000), d = ids.get(key + 1001); if (b !== undefined && c !== undefined && d !== undefined) I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aRun', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(B, 3)); g.setIndex(I);
    const size = 128, data = new Uint8Array(size * size * 4), wrap = (x, y, k, o) => { const u = x / size * k, v = y / size * k, a = u / k, b = v / k; const n = (p, r) => noise(p + o, r + o * 3); return (n(u, v) * (1 - a) + n(u - k, v) * a) * (1 - b) + (n(u, v - k) * (1 - a) + n(u - k, v - k) * a) * b; };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = (y * size + x) * 4; [[8, 11], [16, 37], [32, 71]].forEach(([k, f], n) => { data[o + n] = 255 * wrap(x, y, k, f); }); data[o + 3] = 255; }
    const map = new THREE.DataTexture(data, size, size); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
    const uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uMap: { value: map }, uSun: { value: new THREE.Vector3(...STREAM_MAP.sky.light.sunDir).normalize() } };
    const mesh = WATERS.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms,
        vertexShader: `attribute vec4 aRun; attribute vec3 aEdge; uniform float uTime; varying vec4 vRun; varying vec3 vEdge, vAt;
            #include <fog_pars_vertex>
            void main() { vRun = aRun; vEdge = aEdge; vec3 p = position; p.y += 0.9 * sin(p.x * 0.045 + uTime * 1.7) + 0.7 * sin(p.z * 0.052 - uTime * 1.4) + 2.2 * aEdge.y * sin(aRun.x * 0.16 - uTime * 9.0 + aRun.y * 0.05);
                vAt = p; vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uTime; uniform sampler2D uMap; uniform vec3 uSun; varying vec4 vRun; varying vec3 vEdge, vAt;
            #include <fog_pars_fragment>
            // Two layers of the same pattern, each carried along for two seconds and faded out before it is stretched too far
            vec3 carried(vec2 k, float go) { float a = fract(uTime * 0.5), b = fract(uTime * 0.5 + 0.5); vec2 q = vec2(vRun.y, vRun.x) * k; float w = abs(2.0 * a - 1.0);
                return mix(texture2D(uMap, q - vec2(0.0, go * a * 2.0 * k.y)).rgb, texture2D(uMap, q + vec2(0.37, 0.61) - vec2(0.0, go * b * 2.0 * k.y)).rgb, w); }
            void main() {
                float go = vRun.z * 60.0, fast = clamp(vRun.z * 1.5, 0.0, 1.0), rush = vEdge.y;
                vec3 streak = carried(vec2(1.0 / 150.0, 1.0 / 620.0), go), fine = carried(vec2(1.0 / 62.0, 1.0 / 210.0), go), still = texture2D(uMap, vAt.xz / 210.0 + uTime * 0.012).rgb;
                vec3 n = normalize(vec3((fine.r - 0.5) * 0.55 + (still.g - 0.5) * 0.5 + 0.03 * sin(vAt.x * 0.05 + uTime * 1.7), 1.0, (fine.g - 0.5) * 0.4 + (still.r - 0.5) * 0.5)), v = normalize(cameraPosition - vAt);
                float f = pow(1.0 - max(dot(n, v), 0.0), 4.0), deep = smoothstep(0.0, 60.0, vEdge.z);
                vec3 c = mix(mix(vec3(0.33, 0.36, 0.22), vec3(0.07, 0.24, 0.25), deep), vec3(0.62, 0.76, 0.82), 0.10 + 0.72 * f);
                c += vec3(1.0, 0.93, 0.76) * pow(max(dot(reflect(-v, n), uSun), 0.0), 90.0) * 0.9;
                float lines = smoothstep(0.55, 0.72, streak.g * 0.6 + streak.b * 0.4) * fast * smoothstep(3.0, 26.0, vEdge.z);
                float foam = max(lines * 0.52, smoothstep(0.52, 0.8, fine.b * 0.5 + fine.g * 0.35 + vEdge.x * (0.25 + 0.55 * fast)) * smoothstep(0.05, 0.5, vEdge.x));
                foam = max(foam, rush * smoothstep(0.34, 0.62, fine.g * 0.55 + streak.b * 0.45));
                c = mix(c, vec3(0.88, 0.95, 0.94), clamp(foam, 0.0, 0.92)); float alpha = mix(mix(0.62, 0.9, deep), 0.98, max(f, foam));
                gl_FragColor = vec4(c, alpha);
                #include <fog_fragment>
                #include <colorspace_fragment>
            }`,
    })); mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.name = 'water'; mesh.userData.noHit = true; group.add(mesh);
    let was = '';
    WATERS.refresh = tide => {
        const key = `${tide.gate.toFixed(2)} ${tide.dam.toFixed(2)} ${tide.rise.toFixed(2)} ${tide.surge.toFixed(1)}`; if (key === was) return; was = key;
        const pos = g.attributes.position, run = g.attributes.aRun, edge = g.attributes.aEdge;
        // Along the stream only `s` matters: work it out once per step of it
        const T = Array.from({ length: Math.ceil(SAMPLES.s.at(-1) / 10) + 2 }, (_, i) => [levelAt(i * 10, tide), Math.max(0, (levelAt(i * 10 - 12, tide) - levelAt(i * 10 + 12, tide)) / 24), speedAt(i * 10, tide)]);
        where.forEach((o, i) => { const k = o.s / 10, a = Math.floor(k), u = k - a, mix = n => T[a][n] + (T[a + 1][n] - T[a][n]) * u; pos.setY(i, F + mix(0)); const side = Math.max(0, Math.min(1, -o.e / 110)); run.setZ(i, mix(2) * side * (2 - side) * 1.15); run.setW(i, mix(1)); edge.setY(i, ramp(0.05, 0.2, mix(1)) * ramp(0.2, 0.5, mix(2)) * ramp(0, 14, -o.e)); });
        pos.needsUpdate = run.needsUpdate = edge.needsUpdate = true;
    };
    WATERS.tick = s => { uniforms.uTime.value = (uniforms.uTime.value + s) % 1000; };
    WATERS.refresh({ gate: 0, dam: 0, rise: 0, surge: 0 });
}

// --- What grows and lies about ---
function stones(matt) {
    const lump = (r, i, sy = 0.8) => { const g = new THREE.SphereGeometry(r, r > 18 ? 22 : 12, r > 18 ? 14 : 8), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const s = 0.86 + 0.2 * noise(P.getX(k) / r * 1.6 + i * 9, P.getY(k) / r * 1.6 + P.getZ(k) / r * 1.3); P.setXYZ(k, P.getX(k) * s, P.getY(k) * s * sy, P.getZ(k) * s); } g.computeVertexNormals(); return g; };
    ROCKS.forEach((o, i) => { const y = restLevel(o.s); matt.push(put(lump(o.r * 1.12, i, 1), STONE[i % 4], o.x, y + o.up - o.r, o.z), put(cyl(o.r * 1.04, o.r * 1.2, 46, 18), STONE[i % 4], o.x, y - 24, o.z)); for (let k = 0; k < 4; k++) matt.push(put(ball(o.r * 0.42, 10), [0x5f8a3a, 0x7a9a42][k % 2], o.x + Math.sin(k * 1.9 + i) * o.r * 0.6, y + o.up - 5, o.z + Math.cos(k * 1.9 + i) * o.r * 0.6, { sy: 0.35 })); });
    const r = random(17), n = SAMPLES.x.length;
    for (let i = 0; i < 330; i++) { const k = Math.floor(r(0, n)), side = i % 2 ? 1 : -1, c = side * (SAMPLES.w[k] + r(-16, 22)), [x, z] = at(SAMPLES.s[k], c), e = find(x, z).e; if (e < -22 || e > 24) continue; const q = r(4, e > 2 ? 15 : 9); matt.push(put(lump(q, i, 0.7), STONE[i % 4], x, groundAt(x, z) + q * 0.2, z, { ry: r(0, 3) })); }
}
/** Is there room for something of radius r beside the water, and not in the line of sight from the start to the fortress? */
function dry(x, z, r) {
    if (find(x, z).e < r) return false;
    const [ax, , az] = STREAM_MAP.starts[0], [bx, bz] = at(STREAM.lodge.s, STREAM.lodge.c), l = Math.hypot(bx - ax, bz - az), k = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, off = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l;
    return !(k > -200 && k < l && off < 60 + k * 0.1 && r > 30);
}
/** A flat blade: thousands of them are drawn. */
const flat = points => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
function plants(matt, group) {
    const r = random(31), many = quality().trees >= 0.6 ? 1 : 0.5, blades = Math.round(9000 * many), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    const tuft = flat([[-3.4, 0], [3.4, 0], [2.4, 0.55], [5, 1], [0.8, 0.62], [-1.6, 0.96], [-1.6, 0.5], [-5, 0.8]]), grass = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 }), blades); let n = 0;
    for (let i = 0; i < blades * 3 && n < blades; i++) { // thick along the banks, thinner away from them
        const k = Math.floor(r(0, SAMPLES.x.length)), out = i % 3 ? r(10, 60) : r(50, 260), [x, z] = at(SAMPLES.s[k], (i % 2 ? 1 : -1) * (SAMPLES.w[k] + out)), edge = find(x, z).e; if (edge < 9) continue;
        const h = r(9, 19) + (edge > 60 ? r(0, 14) : 0); m.compose(v.set(x, F + groundAt(x, z) - 1, z), q.setFromEuler(e.set(r(-0.2, 0.2), r(0, TAU), r(-0.2, 0.2))), s.set(1.2, h, 1.2)); grass.setMatrixAt(n, m); grass.setColorAt(n++, c.set([0x648a38, 0x4f7a30, 0x7d9a44, 0x416c2c][i % 4]));
    }
    grass.count = n; grass.frustumCulled = false; grass.receiveShadow = true; group.add(grass);
    // Reeds and cattails, where the water is slack: ponds, pool, inner bends
    const blade = new THREE.InstancedMesh(flat([[-2.4, 0], [2.4, 0], [1.5, 0.6], [0.2, 1], [-1.3, 0.6]]), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), 1500); n = 0;
    const clump = (sAt, cAt, w, count) => { for (let i = 0; i < count && n < 1500; i++) { const [cx, cz] = at(sAt, cAt), x = cx + r(-w, w), z = cz + r(-w, w); if (find(x, z).e < -20) continue; const y = groundAt(x, z), h = r(46, 92); m.compose(v.set(x, F + y, z), q.setFromEuler(e.set(r(-0.1, 0.1), r(0, TAU), r(-0.1, 0.1))), s.set(1, h, 1)); blade.setMatrixAt(n, m); blade.setColorAt(n++, c.set([0x5f8238, 0x748f42, 0x4d7233, 0x96914c][i % 4])); if (i % 8 === 0) { const t = inside(matt, x + 3, y, z, { rz: r(-0.06, 0.06) }); t(cyl(1.2, 1.6, h + 16, 7), 0x7a9448, 0, (h + 16) / 2, 0); t(cushion(7.4, 24, 7.4, 3.4), 0x6b4526, 0, h + 8, 0); } } };
    for (let i = 0; i < 46; i++) { const sAt = r(80, SAMPLES.s.at(-1) - 60); if (Math.abs(sAt - GATE_S) < 90 || Math.abs(sAt - DAM_S) < 120) continue; clump(sAt, (i % 2 ? 1 : -1) * (widthAt(sAt) + r(0, 12)), 24, 26); }
    blade.count = n; blade.frustumCulled = false; group.add(blade);
    // Flowers of a wet meadow, toadstools that the rain has brought out, burdock leaves as large as sails
    for (let i = 0; i < 210; i++) { const k = Math.floor(r(0, SAMPLES.x.length)), [x, z] = at(SAMPLES.s[k], (i % 2 ? 1 : -1) * (SAMPLES.w[k] + r(24, 170))); if (!dry(x, z, 16)) continue; const y = groundAt(x, z), t = inside(matt, x, y, z, { ry: r(0, 6), rz: r(-0.12, 0.12) });
        if (i % 6 === 0) { const k2 = r(0.8, 1.7); t(cyl(4 * k2, 5 * k2, 18 * k2, 12), 0xf3ead6, 0, 9 * k2, 0); t(new THREE.SphereGeometry(13 * k2, 20, 9, 0, TAU, 0, Math.PI / 2), 0xcf3a2a, 0, 16 * k2, 0, { sy: 0.8 }); for (let j = 0; j < 6; j++) t(ball(1.9 * k2, 8), 0xfff8ea, Math.sin(j * 1.9) * 8 * k2, (22.4 - (j % 2) * 2) * k2, Math.cos(j * 1.9) * 8 * k2, { sy: 0.5 }); }
        else if (i % 6 === 1) for (let j = 0; j < 5; j++) { const a = j * 1.26, g = ball(21, 16).scale(0.72, 0.07, 1.15).rotateX(-0.34).translate(0, 8, 24), q = [0x3f7634, 0x4f8a3e][j % 2]; t(g, q, 0, 5 + j * 2, 0, { ry: a }); t(tube([[0, 0, 0], [Math.sin(a) * 14, 9 + j * 2, Math.cos(a) * 14], [Math.sin(a) * 42, 19 + j * 2, Math.cos(a) * 42]], 1.1, 6, 5), 0xa9b86a, 0, 1, 0); }
        else { const h = r(20, 38), petal = [0xf4d03a, 0xffffff, 0x7f8fe0, 0xe86a8a][i % 4]; t(cyl(0.7, 0.9, h, 6), 0x5f8a3a, 0, h / 2, 0); for (let j = 0; j < 6; j++) t(ball(3.4, 8), petal, Math.sin(j / 6 * TAU) * 4, h, Math.cos(j / 6 * TAU) * 4, { sy: 0.35 }); t(ball(2.4, 8), 0xf0b030, 0, h + 1, 0); } }
}
function trees(wood, matt) {
    const r = random(44), crown = (x, y, z, k, c, sy = 0.86) => { const g = k > 80 ? new THREE.SphereGeometry(k, 11, 8) : new THREE.SphereGeometry(k, 13, 9), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const s = 0.82 + 0.36 * noise(P.getX(i) / k * 3 + x, P.getY(i) / k * 3 + P.getZ(i) / k * 2 + z); P.setXYZ(i, P.getX(i) * s, P.getY(i) * s * sy, P.getZ(i) * s); } g.computeVertexNormals(); matt.push(put(g, c, x, y, z)); };
    const LEAF = [0x4f8036, 0x67923f, 0x3f6f33, 0x7c9c4a];
    // Pollard willows by the water, their heads on short thick trunks; the storm has taken a branch here and there
    for (const [s, side] of [[230, 1], [700, 1], [1290, -1], [1560, 1], [2080, -1], [2300, 1], [3060, 1], [3420, 1], [4760, 1], [5000, -1], [5240, 1], [5460, -1]]) { const [x, z] = at(s, side * (widthAt(s) + 165)); if (find(x, z).e < 125 || !dry(x, z, 31)) continue; const y = groundAt(x, z); wood.push(put(cyl(19, 30, 120, 14), DARK_WOOD, x, y + 56, z, { rz: r(-0.1, 0.1) })); crown(x, y + 128, z, 34, 0x6f5436); for (let k = 0; k < 15; k++) { const a = k * 2.4, l = r(60, 104); wood.push(put(tube([[0, 0, 0], [Math.sin(a) * l * 0.4, l * 0.7, Math.cos(a) * l * 0.4], [Math.sin(a) * l * 0.95, l * 0.72, Math.cos(a) * l * 0.95]], 1.9, 8, 5), 0x8a7a3e, x, y + 136, z)); crown(x + Math.sin(a) * l * 0.9, y + 136 + l * 0.62, z + Math.cos(a) * l * 0.9, r(19, 30), LEAF[k % 4], 1.2); } }
    // Alders and birches farther off, a wood all round the meadow
    for (let i = 0; i < 150; i++) { const a = i / 150 * TAU + r(-0.02, 0.02), d = r(1500, 2500), x = Math.sin(a) * d, z = -100 + Math.cos(a) * d, y = height(x, z), h = r(380, 660); wood.push(put(cyl(9, 16, h, 8), i % 3 ? 0x6f5a44 : 0xe9e6da, x, y + h / 2, z)); for (let k = 0; k < 3; k++) crown(x + r(-50, 50), y + h * (0.6 + k * 0.2), z + r(-50, 50), r(90, 145), LEAF[(i + k) % 4]); }
    for (let i = 0; i < 80; i++) { const x = r(-1120, 1120), z = r(-1320, 1120), k = r(26, 52); if (!dry(x, z, k + 100)) continue; crown(x, groundAt(x, z) + k * 0.4, z, k, LEAF[i % 4], 0.8); }
}
function works(wood, matt, shiny) {
    // The culvert the stream comes out of, with a footbridge above it
    const y = restLevel(0), way = wayAt(0), [x, z] = at(0, 0), back = (d, c = 0) => [x - Math.sin(way) * d + Math.cos(way) * c, z - Math.cos(way) * d - Math.sin(way) * c];
    let [bx, bz] = back(78), t = inside(matt, bx, y, bz, { ry: way }); t(cushion(230, 150, 40, 6), 0x9b978c, 0, 26, -14); t(new THREE.TorusGeometry(46, 9, 12, 36), 0xb0aca0, 0, 20, 6); t(cyl(44, 44, 4, 32), 0x14201f, 0, 20, 5, { rx: Math.PI / 2 }); for (let i = 0; i < 8; i++) t(ball(12, 10), [0x5f8a3a, 0x4a7434][i % 2], -96 + i * 27, 94 + (i % 3) * 4, 0, { sy: 0.45 });
    [bx, bz] = back(-52); t = inside(wood, bx, y, bz, { ry: way }); for (let i = 0; i < 17; i++) t(cushion(13, 6, 58, 2), [WOOD, 0x8d6240, 0xa67850][i % 3], (i - 8) * 14, 62 - ((i - 8) / 8) ** 2 * 12, 0, { ry: ((i * 7) % 5 - 2) * 0.012 });
    for (const q of [-1, 1]) { t(tube([[-116, 46, q * 26], [0, 58, q * 26], [116, 46, q * 26]], 5, 20, 9), DARK_WOOD); t(tube([[-116, 84, q * 27], [0, 97, q * 27], [116, 84, q * 27]], 3.6, 20, 9), WOOD); for (let i = 0; i < 6; i++) { const u = -100 + i * 40; t(cyl(3.4, 3.8, 42, 9), DARK_WOOD, u, 74 - (u / 100) ** 2 * 11, q * 27); } }
    // A pair of wellingtons on the bridge, a jacket over the rail: whoever built the gate is not far
    t = inside(shiny, bx, y + 66, bz, { ry: way }); for (const q of [0, 1]) { t(cushion(8, 6, 19, 2.6), 0xd8b02a, 40 + q * 12, 3, 3); t(cyl(5, 4.4, 20, 14), 0xe8c034, 40 + q * 12, 13, -3); } t = inside(matt, bx, y, bz, { ry: way }); t(cushion(44, 32, 5, 2.4), 0xd2492e, -42, 82, 28, { rx: 0.06 }); t(cushion(44, 26, 5, 2.4), 0xba3c26, -42, 84, 22);
    // What the storm has brought: torn branches on the banks, a shutter, an umbrella turned inside out
    const r = random(77); for (let i = 0; i < 26; i++) { const s = r(200, SAMPLES.s.at(-1) - 100), [qx, qz] = at(s, (i % 2 ? 1 : -1) * (widthAt(s) + r(16, 60))); if (!dry(qx, qz, 14)) continue; const l = r(24, 62), o = inside(wood, qx, groundAt(qx, qz) + 4, qz, { ry: r(0, 6), rx: r(-0.1, 0.1) }); o(cyl(2.4, 4.6, l * 2, 8), DARK_WOOD, 0, 0, 0, { rz: Math.PI / 2 }); o(cyl(1.4, 2.6, l * 0.9, 7), DARK_WOOD, l * 0.3, 9, 5, { rz: 0.9, rx: 0.4 }); for (let k = 0; k < 4; k++) { const m = inside(matt, qx, groundAt(qx, qz) + 6, qz, { ry: i }); m(cushion(9, 1, 15, 3), 0x6f9a42, r(-l, l), r(0, 8), r(-10, 10), { ry: k }); } }
    { const [ux, uz] = at(3300, widthAt(3300) + 150), o = inside(shiny, ux, groundAt(ux, uz) + 30, uz, { rz: 1.9, ry: 0.6 }); o(new THREE.SphereGeometry(52, 8, 6, 0, TAU, 0, 1.15), 0x3f6fae, 0, -10, 0, { sy: 0.8 }); o(cyl(1.4, 1.4, 96, 8), 0xc4ccd2, 0, -12, 0); o(new THREE.TorusGeometry(7, 2, 8, 16, Math.PI), DARK_WOOD, 7, -60, 0, { rz: Math.PI }); }
}
/** The arc over the wood, faint, with its paler twin turned round outside of it. */
function rainbow(group) {
    const arc = (r0, r1, flip, k) => { const g = new THREE.RingGeometry(r0, r1, 90, 8, 0.12, Math.PI - 0.24), P = g.attributes.position, C = []; const c = new THREE.Color(); for (let i = 0; i < P.count; i++) { let u = (Math.hypot(P.getX(i), P.getY(i)) - r0) / (r1 - r0); const a = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) * k * Math.min(1, P.getY(i) / 500); if (flip) u = 1 - u; c.setHSL(0.76 * (1 - u), 0.9, 0.55); C.push(c.r * a, c.g * a, c.b * a); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
    for (const g of [arc(1500, 1640, false, 0.34), arc(1800, 1910, true, 0.1)]) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(1500, F - 260, 2150); m.rotation.y = Math.PI + 0.62; m.renderOrder = -1; group.add(m); }
}

export function buildStream() {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; land(group); stones(matt); plants(matt, group); trees(wood, matt); works(wood, matt, shiny);
    for (const [parts, look] of [[wood, { roughness: 0.75 }], [matt, { roughness: 0.82 }], [shiny, { roughness: 0.28, metalness: 0.1 }]]) { const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    rainbow(group); water(group);
    return { group, blades: null };
}
