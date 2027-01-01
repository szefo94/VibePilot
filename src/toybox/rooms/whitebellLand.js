/**
 * What Whitebell lies in: the plain with its mud, ruts and puddles, the moat, the mountains, columns of smoke, crows, the last light through the clouds.
 *
 *   buildLand(group)     all of it. The plain is flat where anything stands on it (whitebellMap.js): its craters are painted
 * Every y is measured from the plain. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { part } from '../../core/meshkit.js';
import { noise, stream } from '../../world/roomKit.js';
import { strip } from './lakeShore.js';
import { collar, fortress } from './whitebellCity.js';
import { CITY, FIELD, GATE, WHITEBELL } from './whitebellMap.js';
import { FIELD_AREA, field, hide, mud, rock, smoke, turf } from './whitebellPaint.js';
import { TAU, WIND, beam, box, cone, cyl, fine, lathe, lay, n, orb, rich, sway, worked } from './whitebellKit.js';

const F = groundLevel, light = WHITEBELL.sky.light, f = (x, k = 3) => x.toFixed(k), rgb = hex => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map(v => f(v)).join()})`; };
/** The sky as water shows it: `dir` upwards. */
const SKY = () => `mix(${rgb(light.horizon)}, ${rgb(light.zenith)}, pow(clamp(dir.y, 0.0, 1.0), 0.5))`, SUN = () => { const v = new THREE.Vector3(...light.sunDir).normalize(); return `vec3(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`; };
const WHERE = 'vWhere = (modelMatrix * vec4(transformed, 1.0)).xyz;', after = (s, glsl) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWhere;').replace('#include <project_vertex>', `#include <project_vertex>\n${WHERE}`); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWhere;\n${glsl}`); };

/** Drawn after all that stands before them, so that what is hidden costs nothing. */
const LAST = 0.5;

/** Two skins: the field with its mud, and the grass all round it, which is spared the cost of mud. */
function plain(group) {
    const [X, Z, W, D] = FIELD_AREA, plush = rich(), E = 3000, grass = /* glsl */`
            vec2 at = vWhere.xz; float far = length(cameraPosition - vWhere);
            vec3 near = texture2D(map, at / 74.0).rgb, ground = mix(near, vec3(0.49, 0.455, 0.29), smoothstep(200.0, 1500.0, far) * 0.6) * ${plush ? '(0.5 + texture2D(map, at.yx / 610.0 + 0.3).rgb * 1.05)' : 'vec3(0.99, 0.97, 0.79)'} * vec3(0.68, 0.64, 0.7);`;
    const skin = (key, more, glow) => {
        const m = new THREE.MeshLambertMaterial({ map: turf() }); m.customProgramCacheKey = () => key;
        m.onBeforeCompile = s => { Object.assign(s.uniforms, { uMud: { value: mud() }, uField: { value: field() } }); after(s, 'uniform sampler2D uMud, uField;'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `${grass}${more} diffuseColor.rgb *= ground;`).replace('#include <emissivemap_fragment>', glow); };
        return m;
    };
    const rect = (x0, z0, x1, z1) => new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, F, (z0 + z1) / 2), put = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = LAST; group.add(o); };
    const around = skin('whitebell-plain', '', ''); for (const q of [[-E, -E, E, Z], [-E, Z + D, E, E], [-E, Z, X, Z + D], [X + W, Z, E, Z + D]]) put(rect(...q), around);
    put(rect(X, Z, X + W, Z + D), skin('whitebell-field', /* glsl */`
            vec3 what = texture2D(uField, vec2(at.x - ${f(X, 1)}, ${f(Z + D, 1)} - at.y) / vec2(${f(W, 1)}, ${f(D, 1)})).rgb, dirt = texture2D(uMud, at / 46.0).rgb * ${plush ? '(0.72 + 0.75 * texture2D(uMud, at.yx / 270.0).g)' : '0.98'};
            float trod = smoothstep(0.26, 0.62, what.r + (0.5 - near.g) * 0.7 * smoothstep(0.0, 0.12, what.r)), road = smoothstep(0.18, 0.6, what.g + (dirt.r - 0.45) * 0.3 * smoothstep(0.0, 0.1, what.g));
            ground = mix(mix(ground, dirt * vec3(0.94, 0.9, 0.86), trod), dirt * vec3(1.2, 1.12, 1.02), road) * (1.0 - 0.45 * smoothstep(0.1, 0.6, what.b));
            ${plush ? `vec3 eye = normalize(vWhere - cameraPosition), dir = vec3(eye.x + (dirt.r - 0.45) * 0.1, max(-eye.y, 0.02), eye.z + (dirt.b - 0.35) * 0.1); float shine = smoothstep(0.42, 0.75, what.b + (0.5 - dirt.g) * 0.5) * smoothstep(0.0, 0.1, what.b) * (0.12 + 0.7 * pow(1.0 - dir.y, 3.0)) * smoothstep(1500.0, 300.0, far); ground *= 1.0 - shine;` : ''}`,
    plush ? `totalEmissiveRadiance += shine * (${SKY()} * 1.5 + vec3(1.0, 0.7, 0.4) * pow(max(dot(normalize(dir), ${SUN()}), 0.0), 40.0));` : ''));
}

function moat(group) {
    const [m0, m1] = GATE.moat, R = CITY.tiers[0].r + 2, water = new THREE.Mesh(new THREE.RingGeometry(m0, m1, n(128), 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: WIND.time },
        vertexShader: 'varying vec3 vAt;\n#include <fog_pars_vertex>\nvoid main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
        fragmentShader: /* glsl */`varying vec3 vAt; uniform float uTime;
            #include <fog_pars_fragment>
            void main() {
                vec3 v = normalize(vAt - cameraPosition); vec2 p = vAt.xz; float far = distance(vAt, cameraPosition), calm = smoothstep(900.0, 100.0, far);
                vec2 wave = calm * vec2(sin(p.x * 0.9 + uTime * 1.1) + sin(p.x * 0.5 - p.y * 0.8 + uTime * 1.5), sin(p.y * 0.7 - uTime) + sin(p.y * 0.6 + p.x * 1.1 + uTime * 1.3)) * 0.022;
                vec3 dir = normalize(vec3(v.x + wave.x, max(-v.y, 0.01), v.z + wave.y)), c = ${SKY()} * 1.25;
                vec2 o = p - vec2(${f(CITY.x, 1)}, ${f(CITY.z, 1)}); float a = dot(dir.xz, dir.xz), b = dot(o, dir.xz), d = b * b - a * (dot(o, o) - ${f(R * R, 1)});
                if (d > 0.0 && b < 0.0) { float t = (-b - sqrt(d)) / max(a, 1e-4), y = dir.y * t; vec2 w = normalize(o + dir.xz * t); float sun = 0.35 + 0.9 * max(dot(w, normalize(${SUN()}.xz)), 0.0); vec3 stone = vec3(0.52, 0.46, 0.38) * sun * (0.6 + 0.4 * smoothstep(0.0, 18.0, y)) * (0.9 + 0.1 * step(0.15, fract(y / 2.4))); c = mix(stone, c, smoothstep(47.0, 50.0, y)); }
                float f = 0.24 + 0.76 * pow(1.0 - dir.y, 3.0); c = mix(vec3(0.1, 0.14, 0.15), c, f); float rim = min(length(o) - ${f(m0, 1)}, ${f(m1, 1)} - length(o)); c += vec3(0.16, 0.15, 0.12) * smoothstep(1.6 + 0.5 * sin(p.x * 0.7 + uTime), 0.0, rim); gl_FragColor = vec4(c, 1.0);
                #include <fog_fragment>
            }` }));
    water.position.set(CITY.x, F + 0.8, CITY.z); group.add(water); const stone = [];
    for (const q of [[[m0 - 9, 0.1], [m0 - 1.4, 1.5], [m0 + 0.4, 1.5], [m0 + 0.8, -1]], [[m1 + 3.4, -0.5], [m1 + 2.6, 2.2], [m1 - 0.4, 2.2], [m1 - 0.8, -1]]]) for (const g of collar(q, n(132, 40))) stone.push(part(g, 0x8d8474, { x: CITY.x, y: F, z: CITY.z, arc: [CITY.x, CITY.z, m0] })); fortress(group, { stone }, () => 0.9);
}

const ridge = (x, z) => { let s = 0, a = 0.5, w = 1; for (let i = 0; i < 5; i++) { const q = 1 - Math.abs(2 * noise(x + i * 17.3, z + i * 9.1) - 1), k = q * q * w; s += a * k; w = Math.min(1, k * 1.7); x *= 2.07; z *= 2.07; a *= 0.5; } return s; };
/** How high the land is at angle `a`, d from the middle: the city leans on the highest range; behind the host there are only burnt hills. */
const high = (a, d) => { const back = 0.5 - 0.5 * Math.cos(a), far = Math.min(1, Math.max(0, (d - 1030) / 620)), x = Math.sin(a) * d, z = Math.cos(a) * d; return far * far * (3 - 2 * far) * (95 + 690 * back ** 1.5) * (0.16 + 1.25 * ridge(x / 640 + 20, z / 640 + 31)) * (1 - 0.35 * Math.max(0, (d - 1900) / 700)) + 30 * far * noise(x / 90, z / 90); };
function mountains(group) {
    const nu = n(300), nv = n(30), P = [], C = [], I = [], U = [], at = (i, j) => { const a = i / nu * TAU, d = 1010 + 1500 * (j / nv) ** 1.25; return [Math.sin(a) * d, high(a, d) - 5, Math.cos(a) * d]; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z] = at(i % nu, j), v = 0.72 + 0.5 * noise(x / 130, z / 130); P.push(x, F + y, z); U.push(i / nu * 210 * 42, y * 1.25 + j / nv * 420); C.push(v, v, v); if (i < nu && j < nv) { const a = j * (nu + 1) + i; I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('round', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, v = new THREE.Vector3().fromBufferAttribute(N, a).add(new THREE.Vector3().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } if (N.getY(nu * 4) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); }
    const skin = new THREE.MeshLambertMaterial({ vertexColors: true }); skin.onBeforeCompile = s => {
        s.uniforms.uRock = { value: rock() }; after(s, 'uniform sampler2D uRock; varying vec3 vFace; varying vec2 vRound;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 round;\nvarying vec3 vFace;\nvarying vec2 vRound;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvFace = normal; vRound = round;');
        s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
            float y = vWhere.y - ${f(F, 1)}; vec3 cliff = texture2D(uRock, vRound / 210.0).rgb, big = ${rich() ? 'texture2D(uRock, vRound / 760.0).rgb' : 'vec3(0.62)'};
            float rough = cliff.r * big.r, flat_ = vFace.y + (rough - 0.5) * 0.5; vec3 stone = mix(vec3(0.34, 0.32, 0.37), vec3(0.52, 0.47, 0.47), big.g) * (0.45 + 1.0 * rough), heath = vec3(0.27, 0.22, 0.16) * (0.7 + 0.7 * rough);
            vec3 c = mix(stone, heath, smoothstep(170.0, 30.0, y + rough * 60.0) * smoothstep(0.5, 0.85, flat_)); c = mix(c, vec3(0.6, 0.62, 0.72), smoothstep(330.0, 500.0, y + rough * 130.0) * smoothstep(0.36, 0.62, flat_));
            diffuseColor.rgb *= c;`);
    }; skin.customProgramCacheKey = () => 'whitebell-range'; const range = new THREE.Mesh(g, skin); range.renderOrder = LAST; group.add(range);
}

/** Smoke that stands over the plain and turns to the eye: [x, z, width, height]. */
function columns(group) {
    const at = [[-620, 780, 130, 420], [260, 830, 170, 520], [640, 660, 110, 360], [-150, 900, 120, 380], [-820, 430, 100, 300], [860, 250, 110, 340]].slice(0, rich() ? 6 : 3), g = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
    const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uTime: WIND.time, uMap: { value: smoke() } },
        vertexShader: 'uniform float uTime; varying vec2 vUv; varying float vSeed; void main() { vec4 o = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); vUv = uv; vSeed = o.x; vec2 side = normalize(vec2(-(cameraPosition.z - o.z), cameraPosition.x - o.x)); float y = position.y; o.xz += side * s.x * (position.x * (0.5 + y) ); o.x += y * y * s.y * 0.35 + sin(uTime * 0.25 + y * 5.0 + o.z) * s.x * 0.12 * y; o.y += y * s.y; gl_Position = projectionMatrix * viewMatrix * o; }',
        fragmentShader: `uniform float uTime; uniform sampler2D uMap; varying vec2 vUv; varying float vSeed; void main() { vec2 q = vUv; q.x += 0.06 * sin(q.y * 11.0 - uTime * 0.7 + vSeed) * q.y; float a = texture2D(uMap, q).a * (0.75 + 0.25 * sin(q.y * 19.0 - uTime * 0.9 + vSeed + q.x * 5.0)); gl_FragColor = vec4(mix(vec3(0.5, 0.26, 0.13), vec3(0.17, 0.145, 0.15), smoothstep(0.0, 0.2, vUv.y)), a * 0.62 * (1.0 - vUv.y * 0.5)); }` }), at.length);
    at.forEach(([x, z, w, h], i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, 1).setPosition(x, F - 4, z))); m.frustumCulled = false; m.renderOrder = 1; group.add(m);
    if (!rich()) return;
    // The last light: shafts from a gap in the clouds down onto the city
    const d = new THREE.Vector3(...light.sunDir).normalize(), pos = [], k = [], tri = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], right = new THREE.Vector3(d.z, 0, -d.x).normalize(), r = stream(66); for (let i = 0; i < 5; i++) { const o = new THREE.Vector3(CITY.x, F + 40, CITY.z).addScaledVector(right, -260 + i * 120 + r(-30, 30)).add(new THREE.Vector3(0, r(0, 120), r(-80, 120))), w = r(60, 130), l = r(620, 900); for (const [u, v] of tri) { const q = o.clone().addScaledVector(d, v * l).addScaledVector(right, (u - 0.5) * w * (1 - v * 0.35)); pos.push(q.x, q.y, q.z); k.push(u, v); } }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(k, 2)); const shafts = new THREE.Mesh(s, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uTime: WIND.time }, vertexShader: 'varying vec2 vUv; varying float vFar; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 vUv; varying float vFar; uniform float uTime; void main() { float a = sin(3.14159 * vUv.x); gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * a * a * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.5, vUv.y) * smoothstep(60.0, 420.0, vFar) * (0.085 + 0.02 * sin(uTime * 0.3 + vUv.y * 4.0)), 1.0); }' })); shafts.renderOrder = 2; shafts.frustumCulled = false; group.add(shafts);
}
function crows(group) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1.6, -0.5, 0, 0, 0.5, 0, 0, 0, 0, -1.8, 0.5, 0, 0, -0.5, 0, 0, 0.3, 0, 0.7, 0.3, 0, -0.6, 3.4, 0, -0.7, -0.3, 0, -0.6, -0.3, 0, 0.7, -3.4, 0, -0.7], 3)); g.computeVertexNormals();
    const skin = sway(new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.DoubleSide }), 'crow', 'float q = fract(foot.x * 0.137 + foot.z * 0.071), a = uTime * (0.22 + 0.16 * q) + q * 40.0, r = 30.0 + 60.0 * fract(q * 7.3); transformed.y += abs(transformed.x) * sin(uTime * (7.0 + 3.0 * q) + q * 30.0) * 0.55 + 9.0 * sin(a * 1.7 + q * 9.0); transformed = vec3(cos(a) * (transformed.x + r) + sin(a) * transformed.z, transformed.y, -sin(a) * (transformed.x + r) + cos(a) * transformed.z);'), r = stream(88), list = Array.from({ length: n(26, 8) }, (_, i) => [[-250, 620, 180, -430][i % 4] + r(-40, 40), r(70, 170), [480, 500, 150, 90][i % 4] + r(-40, 40), 0, r(0.6, 0.9)]), m = lay(g, skin, list, { lit: false }); m.children.forEach(o => { o.frustumCulled = false; }); group.add(m);
}

/** What lies about: boulders, tufts of grass, arrows by the hundred, shields, helmets, broken spears. */
function litter(group) {
    const r = stream(21), stones = [], tufts = [], arrows = [], shields = [], helms = [], poles = []; const free = (x, z, m = 0) => Math.hypot(x - CITY.x, z - CITY.z) > 384 + m && !(Math.abs(x - 40) < 74 && z > -40), onMound = (x, z) => FIELD.beacons.some(({ at }) => Math.hypot(x - at[0], z - at[1]) < 76);
    for (let i = 0; i < 190; i++) { const a = r(0, TAU), d = r(390, 960), x = CITY.x + Math.sin(a) * d, z = CITY.z + Math.cos(a) * d; if (!free(x, z)) continue; const k = r(1.4, 7); stones.push([x, k * 0.15, z, [r(-0.3, 0.3), r(0, TAU), r(-0.3, 0.3)], [k, k * r(0.5, 0.9), k * r(0.7, 1.2)], [0x9a9288, 0x837b72, 0xa39a8a][i % 3]]); }
    for (let i = 0; i < n(3800, 900); i++) { const x = r(-760, 760), z = r(-120, 760); if (!free(x, z, 4) || onMound(x, z) || (Math.abs(x) < 420 && z > 60 && z < 560 && r() < 0.8)) continue; tufts.push([x, -0.3, z, r(0, TAU), [r(0.8, 1.7), r(0.6, 1.5), r(0.8, 1.7)], [0x85784e, 0x736a44, 0x96825a, 0x655f3c][i % 4]]); }
    for (let i = 0; i < n(620, 220); i++) arrows.push([r(-420, 420), 0.7, r(-8, 330) * r(0.4, 1), [r(0.25, 0.7), r(0, TAU), 0], r(0.9, 1.25), i % 2 ? 0xd8c69a : 0xa6946c]);
    for (let i = 0; i < 46; i++) { const x = r(-430, 430), z = r(20, 420); [shields, helms, poles][i % 3].push([x, [0.7, 0.3, 0.8][i % 3], z, [r(-0.5, 0.5) + (i % 3 ? 0 : 0.5), r(0, TAU), r(-0.5, 0.5)], i % 3 ? 1 : 1.15, [[0x5b86c4, 0xa84034, 0x74747e], [0x8a8f9a, 0x6a6a74], [0xffffff]][i % 3][i % (i % 3 === 2 ? 1 : i % 3 ? 2 : 3)]]); }
    const lump = new THREE.IcosahedronGeometry(1, rich() ? 2 : 1), P = lump.attributes.position; for (let i = 0; i < P.count; i++) { const q = 0.72 + 0.5 * noise(P.getX(i) * 1.7 + 9, P.getY(i) * 1.7 + P.getZ(i) * 1.3 + 4); P.setXYZ(i, P.getX(i) * q, P.getY(i) * q, P.getZ(i) * q); } lump.computeVertexNormals(); const g = worked([part(lump, 0xffffff)], 2.4);
    group.add(lay(g, new THREE.MeshLambertMaterial({ map: rock(), vertexColors: true }), stones, { cell: 700, shadow: fine() }));
    const blades = []; for (let i = 0; i < (rich() ? 6 : 4); i++) { const a = i * 2.4; blades.push(part(strip(0.55, 2, 0.1, 0.5).scale(1, 2.6 + (i * 7) % 3, 1).rotateX(0.3 + 0.12 * (i % 3)).rotateY(a), null, { x: Math.sin(a) * 0.5, z: Math.cos(a) * 0.5 })); } const grass = worked(blades, 4); grass.deleteAttribute('uv');
    group.add(lay(grass, sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'tuft', 'transformed.x += position.y * position.y * 0.05 * sin(uTime * 1.7 + foot.x * 0.05 + foot.z * 0.03);', s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), nonPerturbedNormal = normal;'); }), tufts, { cell: 420 }));
    const plainly = new THREE.MeshLambertMaterial({ vertexColors: true }), cloth = new THREE.MeshLambertMaterial({ vertexColors: true, map: hide() }); group.add(lay(worked([part(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 3, 1, true), 0xffffff, { y: 0.4 }), ...[0, 1].map(k => part(new THREE.PlaneGeometry(0.5, 0.7), 0xf4ecd8, { y: 1.3, ry: k * Math.PI / 2 }))], 4), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), arrows, { cell: 420 }));
    group.add(lay(worked([part(cyl(1.3, 1.3, 0.16, 16), 0xffffff), part(orb(0.4, 8), 0xb0b0b8, { sy: 0.5, y: 0.1 })], 3), cloth, shields), lay(worked([part(lathe([[0.62, 0], [0.6, 0.5], [0.34, 0.95], [0, 1.2]], 10), 0xffffff), part(box(0.14, 0.8, 0.1), 0xd0d0d8, { z: 0.6, y: 0.2 })], 3), plainly, helms), lay(worked([beam(cyl(0.09, 0.09, 4.4, 5), 0x8a6a48, 0, 1.2), part(cone(0.24, 0.9, 4), 0xb8bcc8, { y: 3.8 })], 3), plainly, poles));
}

export function buildLand(group) { plain(group); moat(group); mountains(group); columns(group); crows(group); litter(group); }
export const earth = () => new THREE.MeshLambertMaterial({ map: turf(), vertexColors: true });
