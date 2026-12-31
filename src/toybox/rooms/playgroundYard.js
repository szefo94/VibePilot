/**
 * The ground of the village playground and everything round it, late on a summer's afternoon with the first yellow leaves: a lawn worn through
 * where children run, long grass at the fence, limes in the light, cottages, the church, fields as far as one sees.
 *
 *   buildYard(group)          all of it, in a dozen meshes
 *   wind                      { value }: seconds, what grass, leaves and washing sway by (playgroundLife.js sets it)
 *   sway(material, glsl, key) let a material's vertices move by it
 *   CHIMNEYS                  where smoke rises: [x, y, z] from the grass
 *
 * The lawn is one mesh in one pass: a mask says where it is sand, bark or trodden earth, and four small tiles are mixed by it.
 * Every y is measured from the grass. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { BRICKS, CONCRETE, CORRUGATED, GLASS, LAMP, MATT, METAL, P, PLAIN, PLASTIC, ROCK, WOOD, ball, boxAt, brick, look, lookMaterial, pipe, slabX, slabZ, smooth, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';
import { mix, noise } from '../../entities/looks/creature.js';
import { canvasTexture, noise as flat, sheet, speckle, stream, surface } from '../../world/roomKit.js';
import { worn } from './playgroundKit.js';

const F = groundLevel, TAU = Math.PI * 2, SIDES = [-1, 1], HALF = 1100; // HALF: how far the mask reaches
const CEMENT = 0xa39d92, WHITE = 0xf2ecdc, INK = 0x24262c, GLOW = 0xffc870;
const SUN = [-0.7, 0.42, -0.35]; // (as the sky of toybox/places.js has it)
export const wind = { value: 0 };
export function sway(material, glsl, key) {
    material.onBeforeCompile = shader => {
        shader.uniforms.uWind = wind;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${glsl}`);
        material.userData.more?.(shader);
    };
    material.customProgramCacheKey = () => `playground-${key}`;
    return material;
}

// --- The ground ------------------------------------------------------------------------------------------------------------------------
const SANDS = [[-430, 10, 135, 285], [410, 270, 255, 165], [330, -300, 215, 215], [700, 575, 150, 128]], BARKS = [[-40, 330, 185, 185], [0, -430, 225, 115]];
const WAYS = [[[0, -1300], [0, -850], [30, -560], [-10, -280], [-40, 0], [-60, 200], [-40, 330]], [[-40, 0], [140, 40], [280, 130], [410, 250]], [[-40, 0], [-180, 30], [-320, 40], [-430, 0]], [[-10, -280], [140, -300], [330, -300]], [[410, 380], [540, 480], [690, 560]], [[330, -240], [520, -150], [620, -80]], [[-430, 200], [-500, -120], [-560, -400]]];
const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const toWay = (x, z) => { let d = Infinity; for (const w of WAYS) for (let i = 1; i < w.length; i++) { const [ax, az] = w[i - 1], [bx, bz] = w[i], ux = bx - ax, uz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return d; };
const inPatch = (x, z, [cx, cz, a, b]) => 1 - Math.hypot((x - cx) / a, (z - cz) / b);
/** What the ground is at x, z: sand, bark and trodden earth, 0 … 1 each, their edges eaten by the grass. */
function soil(x, z) {
    const wob = (flat(x / 46 + 40, z / 46 + 40) - 0.5) * 0.2 + (flat(x / 13 + 90, z / 13 + 90) - 0.5) * 0.09;
    const most = list => smoothstep(-0.03, 0.1, Math.max(...list.map(p => inPatch(x, z, p))) + wob);
    const sand = most(SANDS), bark = most(BARKS) * (1 - sand); return [sand, bark, smoothstep(46, 16, toWay(x, z) + wob * 130) * (1 - sand) * (1 - bark * 0.8)];
}
function ground(group, trees) {
    const raw = t => { t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, S = 512;
    /** Draw so that it runs on over the tile's edges. */
    const tile = paint => raw(canvasTexture(S, S, ctx => paint(ctx, (x, y, r, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) { ctx.save(); ctx.translate(x + dx, y + dy); fn(); ctx.restore(); } })));
    const lawn = tile((c, wrap) => { const r = stream(5); c.fillStyle = '#76923f'; c.fillRect(0, 0, S, S); for (let i = 0; i < 60; i++) { const q = r(30, 90); wrap(r(0, S), r(0, S), q, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, i % 2 ? 'rgba(92,118,46,0.4)' : 'rgba(150,164,82,0.32)'); g.addColorStop(1, 'rgba(120,140,60,0)'); c.fillStyle = g; c.fillRect(-q, -q, 2 * q, 2 * q); }); }
        for (let i = 0; i < 11000; i++) { const a = r(0, TAU), l = r(5, 15), x = r(0, S), y = r(0, S); c.strokeStyle = `hsla(${r(66, 92)}, ${r(30, 50)}%, ${r(24, 58)}%, 0.6)`; c.lineWidth = r(0.8, 1.9); wrap(x, y, 16, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * l * 0.5 + 2, Math.sin(a) * l * 0.5, Math.cos(a + 0.4) * l, Math.sin(a + 0.4) * l); c.stroke(); }); }
        for (let i = 0; i < 70; i++) { const q = r(2.4, 4); wrap(r(0, S), r(0, S), 9, () => { c.fillStyle = `hsl(${r(92, 112)}, 34%, ${r(34, 44)}%)`; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(Math.cos(k * 2.1) * q, Math.sin(k * 2.1) * q, q, 0, TAU); c.fill(); } }); } }); // (clover)
    const sand = tile((c, wrap) => { const r = stream(7); c.fillStyle = '#dcc08a'; c.fillRect(0, 0, S, S); speckle(c, S, S, r, 9000, ['rgba(130,96,50,0.4)', 'rgba(255,244,210,0.5)', 'rgba(186,146,86,0.45)'], 0.6, 1.7);
        for (let i = 0; i < 34; i++) { const a = r(0, TAU), x = r(0, S), y = r(0, S); for (const s of SIDES) wrap(x + s * Math.cos(a) * 15 - Math.sin(a) * s * 20, y + s * Math.sin(a) * 15 + Math.cos(a) * s * 20, 30, () => { c.rotate(a); for (const [dx, col] of [[2.4, 'rgba(255,246,214,0.5)'], [0, 'rgba(138,100,54,0.42)']]) { c.fillStyle = col; c.beginPath(); c.ellipse(dx, 0, 7.4, 13, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(dx, 18, 6, 6.4, 0, 0, TAU); c.fill(); } c.strokeStyle = 'rgba(255,240,200,0.35)'; c.lineWidth = 1.6; for (let k = -9; k < 12; k += 4.6) { c.beginPath(); c.moveTo(-6, k); c.lineTo(6, k); c.stroke(); } }); } // the soles of small shoes
        for (let i = 0; i < 50; i++) { const q = r(1.6, 4); wrap(r(0, S), r(0, S), 8, () => { c.fillStyle = 'rgba(90,66,36,0.4)'; c.beginPath(); c.arc(1.4, 1.4, q, 0, TAU); c.fill(); c.fillStyle = `hsl(36, ${r(6, 18)}%, ${r(56, 76)}%)`; c.beginPath(); c.arc(0, 0, q, 0, TAU); c.fill(); }); } });
    const bark = tile((c, wrap) => { const r = stream(8); c.fillStyle = '#6e4a30'; c.fillRect(0, 0, S, S); for (let i = 0; i < 2600; i++) { const w = r(8, 26), h = r(4, 10), a = r(0, TAU), l = r(24, 52), hue = r(18, 32); wrap(r(0, S), r(0, S), 28, () => { c.rotate(a); c.fillStyle = 'rgba(30,16,8,0.5)'; c.fillRect(-w / 2 + 1.6, -h / 2 + 2, w, h); c.fillStyle = `hsl(${hue}, ${28 + l / 4}%, ${l}%)`; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = 'rgba(255,230,190,0.16)'; c.fillRect(-w / 2, -h / 2, w, 1.4); }); } });
    const earth = tile((c, wrap) => { const r = stream(9); c.fillStyle = '#b3946a'; c.fillRect(0, 0, S, S); for (let i = 0; i < 90; i++) { const q = r(20, 70); wrap(r(0, S), r(0, S), q, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, i % 2 ? 'rgba(134,104,68,0.35)' : 'rgba(208,180,136,0.35)'); g.addColorStop(1, 'rgba(170,140,100,0)'); c.fillStyle = g; c.fillRect(-q, -q, 2 * q, 2 * q); }); } speckle(c, S, S, r, 5000, ['rgba(84,60,34,0.4)', 'rgba(240,218,178,0.4)'], 0.6, 2); for (let i = 0; i < 130; i++) { const q = r(2, 6.5), l = r(48, 74); wrap(r(0, S), r(0, S), 10, () => { c.fillStyle = 'rgba(70,48,26,0.5)'; c.beginPath(); c.ellipse(1.6, 1.8, q, q * 0.8, 0, 0, TAU); c.fill(); c.fillStyle = `hsl(34, 10%, ${l}%)`; c.beginPath(); c.ellipse(0, 0, q, q * 0.8, 0, 0, TAU); c.fill(); }); } });
    const mask = raw(canvasTexture(512, 512, (c, w, h) => { const img = c.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const m = soil(((i + 0.5) / w * 2 - 1) * HALF, ((j + 0.5) / h * 2 - 1) * HALF), k = (j * w + i) * 4; for (let e = 0; e < 3; e++) img.data[k + e] = m[e] * 255; img.data[k + 3] = 255; } c.putImageData(img, 0, 0); }));
    // Light and dark over all of it: hollows under the swings, damp under the trees and what their crowns keep off the lawn
    const shade = raw(canvasTexture(512, 512, (c, w, h) => {
        const X = v => (v / HALF + 1) / 2 * w, k = w / (2 * HALF), r = stream(12), blot = (x, z, a, b, color, turn = 0) => { c.save(); c.translate(X(x), X(z)); c.rotate(turn); c.scale(a * k, b * k); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, color); g.addColorStop(0.5, color.replace(/[\d.]+\)$/, v => `${parseFloat(v) * 0.75})`)); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
        c.fillStyle = '#cccccc'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) blot(r(-HALF, HALF), r(-HALF, HALF), r(50, 190), r(50, 190), i % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(110,110,110,0.2)');
        for (const x of [330, 490]) blot(x, 270, 34, 80, 'rgba(70,70,70,0.55)'); blot(-430, -215, 60, 40, 'rgba(70,70,70,0.5)'); for (const s of SIDES) blot(-560 + s * 98, -430 - s * 54, 34, 34, 'rgba(80,80,80,0.5)');
        const long = Math.atan2(-SUN[2], -SUN[0]), flatLen = Math.hypot(SUN[0], SUN[2]) / SUN[1]; for (const { x, z, s } of trees) { const up = 150 * s; for (let i = 0; i < 9; i++) blot(x - SUN[0] / SUN[1] * up + r(-60, 60) * s, z - SUN[2] / SUN[1] * up + r(-50, 50) * s, 46 * s * flatLen, 40 * s, 'rgba(40,40,40,0.16)', long); }
    }));
    const m = new THREE.MeshStandardMaterial({ map: lawn, roughness: 1, metalness: 0 });
    m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { uSand: { value: sand }, uBark: { value: bark }, uEarth: { value: earth }, uMask: { value: mask }, uShade: { value: shade } });
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; uniform sampler2D uSand, uBark, uEarth, uMask, uShade;').replace('#include <map_fragment>', /* glsl */`
            vec2 on = vAt / ${(2 * HALF).toFixed(1)} + 0.5; float inside = step(max(abs(on.x - 0.5), abs(on.y - 0.5)), 0.4999);
            vec3 far = texture2D(map, vAt.yx / 1370.0).rgb, c = texture2D(map, vAt / 300.0).rgb * mix(vec3(1.0), far * vec3(2.1, 1.75, 3.6), 0.55);
            vec3 k = texture2D(uMask, on).rgb * inside; float lum = dot(c, vec3(0.6));
            vec3 e = texture2D(uEarth, vAt / 240.0).rgb, s = texture2D(uSand, vAt / 230.0).rgb, b = texture2D(uBark, vAt / 150.0).rgb;
            c = mix(c, e, smoothstep(0.3, 0.62, k.b + (0.3 - lum) * 0.9)); c = mix(c, b, smoothstep(0.35, 0.6, k.g + (b.g - 0.35) * 0.5)); c = mix(c, s, smoothstep(0.3, 0.62, k.r + (0.3 - lum) * 0.8));
            diffuseColor.rgb *= c * mix(1.0, texture2D(uShade, on).r * 1.25, inside);`);
    };
    m.customProgramCacheKey = () => 'playground-ground';
    const lie = new THREE.Mesh(new THREE.PlaneGeometry(6400, 6400, 40, 40).rotateX(-Math.PI / 2), m), p = lie.geometry.attributes.position; // flat to beyond the cottages, then the fields begin to rise
    for (let i = 0; i < p.count; i++) if (Math.max(Math.abs(p.getX(i)), Math.abs(p.getZ(i))) > 1200) p.setY(i, -2.5);
    lie.position.y = F; lie.receiveShadow = true; group.add(lie);
    // Slabs of concrete inside the gate, with a hopscotch in chalk
    const paving = canvasTexture(512, 768, (c, w, h) => { const r = stream(14); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { c.fillStyle = `hsl(36, ${r(5, 10)}%, ${r(60, 70)}%)`; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); } speckle(c, w, h, r, 9000, ['rgba(60,54,44,0.25)', 'rgba(255,250,236,0.25)'], 0.6, 1.8); c.strokeStyle = 'rgba(84,110,48,0.75)'; for (let i = 0; i < 240; i++) { const v = i % 2 ? [r(0, 4) | 0, r(0, 6)] : [r(0, 4), r(0, 6) | 0]; c.lineWidth = r(2, 6); c.beginPath(); c.arc(v[0] * 128, v[1] * 128, r(1, 4), 0, TAU); c.stroke(); }
        c.lineWidth = 5; c.font = '700 58px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const box = (x, y, n, color) => { c.strokeStyle = c.fillStyle = color; for (const d of [0, 1.6]) c.strokeRect(x - 48 + d, y - 48 - d, 96, 96); c.fillText(n, x, y); }; const pink = 'rgba(244,150,190,0.85)', white = 'rgba(255,255,250,0.85)', blue = 'rgba(150,204,240,0.85)'; box(256, 690, '1', white); box(256, 594, '2', pink); box(256, 498, '3', blue); box(208, 402, '4', white); box(304, 402, '5', white); box(256, 306, '6', pink); box(208, 210, '7', blue); box(304, 210, '8', blue); c.strokeStyle = c.fillStyle = pink; c.beginPath(); c.arc(256, 150, 70, Math.PI, 0); c.closePath(); c.stroke(); c.fillText('☀', 256, 122); });
    paving.colorSpace = THREE.NoColorSpace; const slabs = surface(paving, 1); slabs.polygonOffset = true; slabs.polygonOffsetFactor = -1; slabs.polygonOffsetUnits = -2; group.add(sheet(200, 300, slabs, 0, 0.4, -800).rotateZ(Math.PI));
}

// --- Grass and flowers that stand up --------------------------------------------------------------------------------------------------------
function tufts(group) {
    const r = stream(31), blades = (n, wide, high) => { const pos = [], col = [], nor = []; for (let i = 0; i < n; i++) { const a = r(0, TAU), x = r(-5, 5), z = r(-5, 5), h = high * r(0.6, 1), dx = Math.cos(a) * wide, dz = Math.sin(a) * wide, lx = r(-6, 6), lz = r(-6, 6); pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, h, z + lz); col.push(0.5, 0.54, 0.4, 0.5, 0.54, 0.4, 1.12, 1.1, 0.95); for (let k = 0; k < 3; k++) nor.push(0, 1, 0); } return [pos, nor, col]; };
    const geometry = ([pos, nor, col]) => { const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3)); return g; };
    // A daisy, a dandelion, a poppy: the same flower in other colours, three on a stalk of their own
    const bloom = () => { const [pos, nor, col] = blades(3, 0.7, 13); for (let i = 0; i < 3; i++) { const x = r(-9, 9), z = r(-9, 9), h = r(12, 21), q = r(3.4, 4.8), push = (pts, c) => { for (const v of pts) { pos.push(...v); nor.push(0, 1, 0); col.push(...c); } }; push([[x - 0.6, 0, z], [x + 0.6, 0, z], [x, h, z]], [-1, -1, -1]); for (let k = 0; k < 7; k++) { const a = k * TAU / 7, b = a + 0.72; push([[x, h - 0.4, z], [x + Math.sin(a) * q, h + 0.9, z + Math.cos(a) * q], [x + Math.sin(b) * q, h + 0.9, z + Math.cos(b) * q]].reverse(), [2, 2, 2]); } for (let k = 0; k < 5; k++) { const a = k * TAU / 5, b = a + TAU / 5; push([[x, h + 1.8, z], [x + Math.sin(a) * 1.6, h + 0.8, z + Math.cos(a) * 1.6], [x + Math.sin(b) * 1.6, h + 0.8, z + Math.cos(b) * 1.6]], [3, 3, 3]); } } return [pos, nor, col]; };
    const plant = kind => sway(Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { userData: { more: shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); // lit as the lawn is, from either side
        if (kind === 'bloom') shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nif (color.r > 2.5) vColor.rgb = vec3(0.95, 0.72, 0.16); else if (color.r > 1.5) vColor.rgb = instanceColor; else vColor.rgb = vec3(0.4, 0.52, 0.2) * abs(color);');
    } } }), `vec3 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; transformed *= 1.0 - smoothstep(780.0, 1050.0, distance(foot, cameraPosition));
        float lean = position.y * position.y * 0.006; transformed.x += lean * (0.7 + sin(uWind * 1.7 + foot.x * 0.012 + foot.z * 0.02) + 0.4 * sin(uWind * 4.3 + foot.z * 0.2)); transformed.z += lean * 0.6 * sin(uWind * 1.3 + foot.z * 0.03);`, kind);
    const squares = Array.from({ length: 16 }, () => ({ grass: [], bloom: [] })), put = (list, x, z, o) => squares[Math.min(3, Math.floor((x + HALF) / 2 / HALF * 4)) + 4 * Math.min(3, Math.floor((z + HALF) / 2 / HALF * 4))][list].push({ x, z, ...o });
    const count = Math.round(9000 * quality().trees ** 1.6), long = (x, z) => Math.max(smoothstep(900, 1060, Math.abs(x)), smoothstep(820, 960, Math.abs(z)));
    for (let i = 0; i < count * 2; i++) {
        const x = r(-HALF, HALF), z = r(-1080, 1080), [a, b, c] = soil(x, z), bare = Math.max(a, b, c), wild = long(x, z), thick = flat(x / 120 + 7, z / 120 + 7); if (bare > 0.35 || (Math.abs(x) < 105 && z < -640 && z > -960) || r() > 0.25 + 0.5 * thick + wild + bare * 1.5) continue;
        put('grass', x, z, { s: (0.55 + 0.5 * r() + 0.5 * bare) * (1 + 1.5 * wild), c: [r(0.44, 0.6) + thick * 0.06, r(0.58, 0.7), r(0.2, 0.3)] });
    }
    for (let i = 0; i < 520 * quality().trees; i++) { const x = r(-1040, 1040), z = r(-950, 950), wild = long(x, z); if (Math.max(...soil(x, z)) > 0.1 || (Math.abs(x) < 105 && z < -640) || r() > flat(x / 170 + 30, z / 170 + 30) * 1.1 + wild) continue; const k = flat(x / 210 + 60, z / 210); put('bloom', x, z, { s: r(0.7, 1) * (1 + wild * 0.8), c: k > 0.58 ? [1, 0.98, 0.93] : k > 0.42 ? [0.99, 0.78, 0.16] : wild > 0.3 ? [0.88, 0.22, 0.14] : [0.68, 0.56, 0.86] }); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color(), shape = { grass: geometry(blades(7, 1.15, 15)), bloom: geometry(bloom()) }, skin = { grass: plant('grass'), bloom: plant('bloom') };
    for (const q of squares) for (const [kind, list] of Object.entries(q)) if (list.length) {
        const mesh = new THREE.InstancedMesh(shape[kind], skin[kind], list.length); list.forEach((o, i) => { mesh.setMatrixAt(i, M.compose(V.set(o.x, F - 0.5, o.z), Q.setFromAxisAngle(Y, i * 2.4), Z.set(o.s, o.s * (0.85 + (i % 7) * 0.05), o.s))); mesh.setColorAt(i, C.setRGB(...o.c)); });
        mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
    }
}

// --- Trees -------------------------------------------------------------------------------------------------------------------------------------
/** Where trees stand: s is their size, tone how far summer has gone in them. */
function planted() {
    const r = stream(41), out = []; for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + 0.3, q = r(1330, 1500); if (Math.abs(Math.sin(a) + 1) < 0.06) continue; out.push({ x: Math.cos(a) * q, z: Math.sin(a) * q * 0.94, s: r(2, 2.7), tone: i % 4 === 1 ? r(0.7, 1) : r(0, 0.35) }); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.1, q = r(2350, 2950); out.push({ x: Math.cos(a) * q, z: Math.sin(a) * q, s: r(3.2, 4.4), tone: r(0, 0.6) }); }
    return out;
}
function woods(group, trees) {
    const r = stream(43), wood = [], blobs = [], bark = smooth(p => mix(0x6a5038, 0x8c7a5e, 0.5 + 0.6 * noise([p[0] * 2.4, p[1] * 0.4, p[2] * 2.4], 16)));
    for (const { x, z, s, tone } of trees) {
        const lean = r(-14, 14); wood.push(P(pipe([[x, -4, z], [x + lean * 0.3, 40 * s, z], [x + lean, 92 * s, z + lean * 0.4], [x + lean * 1.4, 150 * s, z]], t => (10.5 - 6.5 * t + 7 * Math.exp(-t * 14)) * s, 10, 14), bark, ROCK));
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + r(-0.3, 0.3), h = r(66, 100) * s, out = r(34, 52) * s; wood.push(P(pipe([[x + lean * h / 150 / s, h, z], [x + Math.cos(a) * out * 0.5, h + 14 * s, z + Math.sin(a) * out * 0.5], [x + Math.cos(a) * out, h + 40 * s, z + Math.sin(a) * out]], t => (4 - 2.8 * t) * s, 6, 6), bark, ROCK)); }
        const n = 9; for (let i = 0; i < n; i++) { const a = i * 2.4, k = i / (n - 1), q = Math.sin(0.5 + k * 2.4) * 46 * s; blobs.push({ x: x + lean + Math.cos(a) * q, y: (92 + 92 * k) * s, z: z + Math.sin(a) * q, s: r(34, 46) * s, tone: Math.min(1, tone + r(-0.1, 0.15)), k }); }
    }
    for (let i = 0; i < 46; i++) { const e = i % 4, u = r(-1, 1), x = [u * 1060, u * 1060, -1110, 1110][e], z = [1015, -1015, u * 940, u * 940][e]; if (e === 1 && Math.abs(x) < 260) continue; const s = r(20, 44); blobs.push({ x, y: s * 0.5, z, s, tone: r(0, 0.25), k: 0.4 }); } // elder and lilac along the fence
    const trunks = new THREE.Mesh(look(wood, { tile: 90 }), lookMaterial()); trunks.position.y = F; trunks.castShadow = trunks.receiveShadow = true; group.add(trunks);
    // The leaves: sprigs on a ball, lit as the ball is, so that a crown is round and yet all edges; a dark heart, so that one does not see through it
    const sprig = canvasTexture(256, 256, c => { const q = stream(3); c.clearRect(0, 0, 256, 256); for (let i = 0; i < 74; i++) { const a = q(0, TAU), d = Math.sqrt(q()) * 100, l = q(17, 29); c.save(); c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); c.rotate(a + q(-0.9, 0.9)); const v = Math.round(q(150, 255)); c.fillStyle = `rgb(${v},${v},${Math.round(v * 0.9)})`; c.beginPath(); c.moveTo(-l * 0.5, 0); c.bezierCurveTo(-l * 0.4, -l * 0.5, l * 0.2, -l * 0.46, l * 0.6, 0); c.bezierCurveTo(l * 0.2, l * 0.46, -l * 0.4, l * 0.5, -l * 0.5, 0); c.fill(); c.strokeStyle = 'rgba(70,80,40,0.35)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-l * 0.5, 0); c.lineTo(l * 0.55, 0); c.stroke(); c.restore(); } });
    sprig.colorSpace = THREE.NoColorSpace;
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), N = quality().shadows ? 44 : 26, wide = quality().shadows ? 0.47 : 0.6; // (fewer and larger on phones)
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y); v.set(Math.cos(a) * q, y, Math.sin(a) * q); t.set(r(-1, 1), r(-1, 1), r(-1, 1)).addScaledVector(v, -0.6 * t.dot(v)).normalize(); b.crossVectors(v, t).normalize(); for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = v.clone().multiplyScalar(0.8).addScaledVector(t, e * wide).addScaledVector(b, f * wide); pos.push(...p); p.normalize().lerp(v, 0.4).normalize(); nor.push(...p); uv.push((e + 1) / 2, (f + 1) / 2); } }
    const card = new THREE.BufferGeometry(); for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) card.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    const leaf = sway(Object.assign(new THREE.MeshStandardMaterial({ map: sprig, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1 }), { userData: { more: shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;')
            .replace('#include <emissivemap_fragment>', `vec3 sunward = normalize((viewMatrix * vec4(${SUN.map(q => q.toFixed(3)).join()}, 0.0)).xyz); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.4) * (0.07 + 0.5 * pow(max(dot(normalize(-vViewPosition), -sunward) * -1.0, 0.0), 3.0));`); // the low sun through them
    } } }), `vec3 foot = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float gust = sin(uWind * 0.9 + foot.x * 0.004) + 0.5 * sin(uWind * 2.1 + foot.z * 0.01); transformed += vec3(0.05, 0.012, 0.03) * gust + 0.016 * sin(uWind * vec3(5.1, 4.3, 4.7) + position.zxy * 9.0);`, 'leaf');
    const heart = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.82, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), blobs.length), crowns = new THREE.InstancedMesh(card, leaf, blobs.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), C = new THREE.Color(), D = new THREE.Color();
    blobs.forEach((o, i) => { M.compose(v.set(o.x, F + o.y, o.z), Q.setFromEuler(E.set(i, i * 2.1, 0)), S.setScalar(o.s)); crowns.setMatrixAt(i, M); heart.setMatrixAt(i, M); C.set(0x96b24a).lerp(D.set(0xe0a030), o.tone).lerp(D.set(0xc8622a), Math.max(0, o.tone - 0.7) * 1.4).multiplyScalar(0.84 + 0.3 * o.k); crowns.setColorAt(i, C); heart.setColorAt(i, C.multiplyScalar(0.52)); });
    crowns.castShadow = true; crowns.receiveShadow = heart.receiveShadow = true; for (const m of [heart, crowns]) { m.frustumCulled = false; group.add(m); }
}

// --- The village ------------------------------------------------------------------------------------------------------------------------------------
export const CHIMNEYS = [];
/** Parts modelled round the origin, set down in the village: s times as large, turned by ry. */
const settle = (out, parts, x, z, s, ry) => { for (const q of parts.flat(Infinity)) out.push({ ...q, geo: q.geo.scale(s, s, s).rotateY(ry).translate(x, 0, z) }); };
function cottage(wall, roof, trim, { lit = 0, porch = false, brickwork = false } = {}) {
    const W = 80, D = 55, H = 90, out = [], plaster = smooth(p => mix(wall, 0x8a7a60, Math.max(0, 0.5 - p[1] / 70) * 0.7 + 0.1 * noise(p, 30)));
    out.push(P(new THREE.BoxGeometry(2 * W, H, 2 * D, 8, 5, 6).translate(0, H / 2, 0), brickwork ? 0xa8583e : plaster, brickwork ? BRICKS : CONCRETE), P(boxAt(2 * W + 5, 14, 2 * D + 5, 0, 7, 0), 0x8f887c, ROCK));
    for (const s of SIDES) { out.push(P(slabX([[-D, H], [D, H], [0, H + 76]], 3).translate(s * (W - 1.6), 0, 0), brickwork ? 0xa8583e : wall, brickwork ? BRICKS : CONCRETE)); const a = Math.atan2(76, D), L = Math.hypot(76, D) + 14; for (const e of SIDES) { out.push(P(new THREE.BoxGeometry(2 * W + 22, 4, L).translate(0, 2, L / 2).rotateX(a).rotateY(e < 0 ? Math.PI : 0).translate(0, H + 77, 0), smooth(p => mix(roof, 0x4e5a34, 0.16 + 0.3 * noise(p, 40))), BRICKS)); if (s > 0) out.push(P(tubeX(2.6, 2.6, 2 * W + 22, 8).translate(0, H - 18, e * (D + 10)), 0x7d868c, METAL)); out.push(P(boxAt(3, 5, L, 0, 0, L / 2).rotateX(a).rotateY(e < 0 ? Math.PI : 0).translate(s * (W + 10.6), H + 74, 0), trim, WOOD)); } } out.push(P(tubeX(3.4, 3.4, 2 * W + 22, 10).translate(0, H + 79, 0), mix(roof, 0x2a1a14, 0.3), PLASTIC));
    out.push(P(boxAt(18, 56, 18, 42, 148, 18), 0x9c5140, BRICKS), P(boxAt(23, 5, 23, 42, 177, 18), 0x857c70, CONCRETE), P(tubeY(5, 5, 10, 10).translate(42, 184, 18), 0xb0603c, PLASTIC)); if (!brickwork) out.push(P(tubeY(2, 2, H - 16, 8).translate(W + 2, H / 2 - 4, D + 4), 0x7d868c, METAL));
    const window = (n, w, h) => { const on = n < lit, q = [P(boxAt(w + 9, h + 9, 2.4, 0, 0, 0.6), WHITE, WOOD), P(boxAt(w, h, 1, 0, 0, 2.2), on ? GLOW : 0x41596a, on ? LAMP : GLASS), P(boxAt(1.8, h, 1.6, 0, 0, 3), WHITE, WOOD), P(boxAt(w, 1.8, 1.6, 0, h * 0.18, 3), WHITE, WOOD), P(boxAt(w + 13, 2.6, 6, 0, -h / 2 - 5, 3), 0xd8d0bc, CONCRETE)]; for (const s of SIDES) { q.push(P(slabX([[1, -h / 2], [2.4, -h / 2], [2.4, h / 2], [1, h / 2]], w * 0.2).translate(s * w * 0.38, 0, 0.6), 0xf4eee0, PLAIN)); if (!brickwork) q.push(P(boxAt(w * 0.52, h + 7, 1.8, s * (w * 0.8 + 4), 0, 1.4), trim, CORRUGATED)); } q.push(P(boxAt(w + 2, 5, 6, 0, -h / 2 - 1.6, 6.4), 0x8d5d36, WOOD)); for (let i = 0; i < 7; i++) q.push(P(new THREE.OctahedronGeometry(3).translate((i - 3) * w / 6.6, -h / 2 + 2.4 + (i % 2), 7), [0xd8402f, 0xe86a8a, 0x5c8a3a][i % 3], PLAIN)); return q; };
    [[-50, 0], [50, 1]].forEach(([x, n]) => out.push(...window(n, 24, 30).map(q => ({ ...q, geo: q.geo.translate(x, 54, D) })))); [[-46, 2], [0, 5], [46, 3]].forEach(([x, n]) => out.push(...window(n, 22, 28).map(q => ({ ...q, geo: q.geo.rotateY(Math.PI).translate(x, 54, -D) })))); for (const s of SIDES) { out.push(...window(6, 24, 30).map(q => ({ ...q, geo: q.geo.rotateY(s * Math.PI / 2).translate(s * W, 52, 0) })), ...window(s > 0 ? 1 : 7, 17, 20).map(q => ({ ...q, geo: q.geo.rotateY(s * Math.PI / 2).translate(s * W, 116, 0) }))); }
    out.push(P(boxAt(33, 58, 2.4, 0, 33, D + 0.6), WHITE, WOOD), P(boxAt(26, 53, 2, 0, 31, D + 2), trim, WOOD), P(boxAt(15, 15, 1, 0, 45, D + 3.2), 0x41596a, GLASS), P(ball(1.6).translate(9, 30, D + 4), 0xd9a53a, METAL)); for (let i = 0; i < 2; i++) out.push(P(boxAt(44 - i * 8, 4, 18 - i * 6, 0, 2 + i * 3.6, D + 9 - i * 3), CEMENT, CONCRETE));
    if (porch) { for (const s of SIDES) out.push(P(tubeY(2, 2, 66, 8).translate(s * 24, 36, D + 26), WHITE, WOOD)); out.push(P(slabX([[0, 0], [34, -9], [34, -6], [0, 4]], 60).translate(0, 76, D), roof, BRICKS)); }
    return out;
}
function church() {
    const out = [], lime = smooth(p => mix(0xf4ecd8, 0x9a8c74, Math.max(0, 0.4 - p[1] / 260) + 0.1 * noise(p, 90))), stone = 0xd0c4a8, COPPER = smooth(p => mix(0x5f8f80, 0x3f6a60, 0.5 + 0.6 * noise([p[0], p[1] * 0.3, p[2]], 40))), box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d, 6, 8, 6).translate(x, y, z);
    out.push(P(box(280, 780, 280, 0, 390, 0), lime, CONCRETE), P(box(560, 440, 400, 400, 220, 20), lime, CONCRETE), P(slabX([[-190, 440], [230, 440], [20, 720]], 556).translate(400, 0, 0), lime, CONCRETE)); for (const [y, w] of [[8, 306], [300, 294], [560, 294], [782, 306]]) out.push(P(brick(w, 18, w, 0, y, 0, 5), stone, CONCRETE)); out.push(P(boxAt(580, 26, 424, 400, 13, 20), 0x8f887c, ROCK));
    const a = Math.atan2(280, 210), L = 372; for (const e of SIDES) out.push(P(new THREE.BoxGeometry(590, 9, L).translate(0, 4, L / 2).rotateX(a).rotateY(e < 0 ? Math.PI : 0).translate(400, 722, 20), smooth(p => mix(0xa8483a, 0x6a3a30, 0.4 + 0.5 * noise(p, 70))), BRICKS));
    // Its helm of green copper, a lantern and a gilded cross; a clock that says a quarter past seven, bells behind the louvres
    out.push(P(turned([[206, 790], [196, 812], [128, 868], [112, 896], [150, 944], [158, 990], [120, 1046], [56, 1084], [46, 1096]], 8).rotateY(Math.PI / 8), COPPER, METAL), P(tubeY(40, 40, 76, 8).translate(0, 1130, 0), WHITE, CONCRETE), P(turned([[60, 1166], [58, 1176], [46, 1204], [18, 1236], [8, 1290], [0, 1300]], 8), COPPER, METAL), P(ball(15).translate(0, 1306, 0), 0xe6b84a, METAL), P(boxAt(9, 96, 9, 0, 1360, 0), 0xe6b84a, METAL), P(boxAt(52, 9, 9, 0, 1376, 0), 0xe6b84a, METAL));
    for (let q = 0; q < 4; q++) { const t = g => g.rotateY(q * Math.PI / 2); out.push(P(t(tubeZ(52, 52, 8, 40).translate(0, 490, 142)), stone, CONCRETE), P(t(tubeZ(46, 46, 8, 40).translate(0, 490, 145)), 0xf8f4e6, PLASTIC)); for (let i = 0; i < 12; i++) out.push(P(t(boxAt(i % 3 ? 3 : 5, 11, 2, 0, 37, 0).rotateZ(i * TAU / 12).translate(0, 490, 150)), INK, PLAIN)); out.push(P(t(slabZ([[-3, -6], [3, -6], [2, 26], [-2, 26]], 2).rotateZ(-3.8).translate(0, 490, 151)), INK, PLAIN), P(t(slabZ([[-2, -8], [2, -8], [1, 38], [-1, 38]], 2).rotateZ(-Math.PI / 2).translate(0, 490, 152)), INK, PLAIN));
        const arch = (w, h, d) => slabZ([[-w, 0], [w, 0], ...Array.from({ length: 9 }, (_, i) => [Math.cos(i / 8 * Math.PI) * w, h + Math.sin(i / 8 * Math.PI) * w])], d); for (const x of [-52, 52]) { out.push(P(t(arch(32, 104, 8).translate(x, 602, 141)), stone, CONCRETE), P(t(arch(25, 100, 8).translate(x, 608, 143)), 0x2c2a2a, MATT)); for (let i = 0; i < 6; i++) out.push(P(t(boxAt(48, 9, 4, 0, 0, 0).rotateX(0.6).translate(x, 622 + i * 17, 148)), 0x6d5a44, WOOD)); }
        out.push(P(t(arch(20, 70, 6).translate(0, 350, 141)), stone, CONCRETE), P(t(arch(15, 68, 6).translate(0, 354, 143)), 0x4b6478, GLASS)); }
    for (const e of SIDES) for (let i = 0; i < 4; i++) { const t = g => g.rotateY(e < 0 ? Math.PI : 0).translate(215 + i * 125, 0, 20), arch = (w, h, d) => slabZ([[-w, 0], [w, 0], ...Array.from({ length: 9 }, (_, k) => [Math.cos(k / 8 * Math.PI) * w, h + Math.sin(k / 8 * Math.PI) * w])], d); out.push(P(t(arch(34, 170, 10).translate(0, 122, 200)), stone, CONCRETE), P(t(arch(26, 166, 10).translate(0, 130, 202)), i % 2 === (e > 0 ? 0 : 1) ? 0xe8a44a : 0x4b6478, i % 2 === (e > 0 ? 0 : 1) ? LAMP : GLASS)); for (const y of [180, 240]) out.push(P(t(boxAt(52, 3, 3, 0, y, 209)), INK, METAL)); out.push(P(t(boxAt(3, 200, 3, 0, 220, 209)), INK, METAL), P(t(slabX([[196, 0], [246, 0], [240, 210], [196, 330]], 24).translate(62, 0, 0)), lime, CONCRETE)); }
    return out;
}
function village(group) {
    const out = [], home = (x, z, s, ry, ...how) => { settle(out, cottage(...how), x, z, s, ry); CHIMNEYS.push([x + (42 * Math.cos(ry) + 18 * Math.sin(ry)) * s, 192 * s, z + (-42 * Math.sin(ry) + 18 * Math.cos(ry)) * s]); };
    CHIMNEYS.length = 0;
    home(-1300, 1900, 4.4, 2.6, 0xf3ead4, 0xb05440, 0x3f7a5a, { lit: 3 }); home(300, 2300, 4.8, 3.1, 0xe8cf98, 0x8f4a38, 0x8a4a34, { lit: 2, porch: true }); home(1800, 1500, 4.4, 3.9, 0xc6d8de, 0xb05440, 0x2f5f90, { lit: 4 }); home(-2200, 200, 4.4, 1.5, 0xf7f2e4, 0x6b5a50, 0x2f6f9a, { lit: 1, porch: true }); home(2200, -900, 4.2, -1.4, 0xf3ead4, 0xa94a38, 0x7a5a34, { lit: 2, brickwork: true }); home(-1500, -2300, 4.2, 0.5, 0xeac8a8, 0x8f4a38, 0x4a7a4a, { lit: 2 });
    settle(out, church(), -500, 2500, 1, 0);
    // The lane outside the gate has poles with their wires, and a road sign nobody reads
    const poles = [-1900, -1150, -400, 350, 1100, 1850]; for (const x of poles) { out.push(P(tubeY(7, 10, 520, 10).translate(x, 260, -1560), smooth(p => mix(0x6a5440, 0x8c7a62, 0.5 + noise(p, 20) * 0.6)), WOOD), P(boxAt(8, 9, 120, x, 486, -1560), 0x6a5440, WOOD)); for (const d of [-50, 0, 50]) out.push(P(turned([[2, 0], [6, 3], [4, 8], [6, 11], [3, 16]], 10).translate(x, 491, -1560 + d), 0xe8e4d8, GLASS)); }
    for (let i = 1; i < poles.length; i++) for (const d of [-50, 0, 50]) out.push(P(pipe(Array.from({ length: 7 }, (_, k) => [poles[i - 1] + (poles[i] - poles[i - 1]) * k / 6, 507 - 34 * (1 - (k / 3 - 1) ** 2), -1560 + d]), 1.5, 4, 18), 0x33363b, PLAIN));
    const m = new THREE.Mesh(look(out, { tile: 110 }), lookMaterial()); m.position.y = F; group.add(m); // (the sun's shadows do not reach that far)
}
/** Beyond the cottages: strips of field up to a wooded skyline. */
function fields(group) {
    const n = 72, m = 14, pos = [], col = [], index = [], c = new THREE.Color(), d = new THREE.Color(), TONES = [0xd9b45a, 0x8fa24a, 0xc49a4a, 0xa5b05c, 0xe0c474, 0x7f9442];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, k = j / m, q = 2150 + k * 1300, x = Math.cos(a) * q, z = Math.sin(a) * q, hill = 0.5 + 0.5 * Math.sin(a * 3 + 1) * Math.cos(a * 5) + 0.3 * Math.sin(a * 11), wood = k > 0.86; pos.push(x, F - 6 + smoothstep(0.1, 1, k) * (90 + 130 * hill) + (wood ? 24 + 22 * Math.abs(Math.sin(i * 2.7)) : 0), z); c.set(wood ? 0x5a7040 : TONES[Math.floor(i / 3 + Math.floor(j / 4) * 2.3) % 6]).lerp(d.set(0xe0b48c), k * 0.35); col.push(c.r, c.g, c.b); if (i < n && j < m) { const o = j * (n + 1) + i; index.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
}

// --- The fence and what stands at it ------------------------------------------------------------------------------------------------------------------
function fence(group) {
    const r = stream(57), out = [];
    for (const [x0, z0, x1, z1] of [[-1080, 980, 1080, 980], [-1080, -980, -100, -980], [100, -980, 1080, -980], [-1080, -980, -1080, 980], [1080, -980, 1080, 980]]) {
        const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 34), ry = Math.atan2(-(z1 - z0), x1 - x0), set = (g, k, dy = 0, off = 0) => g.rotateY(ry).translate(x0 + (x1 - x0) * k + Math.sin(ry) * off, dy, z0 + (z1 - z0) * k + Math.cos(ry) * off);
        for (let i = 0; i <= n; i++) { if (r() < 0.025) continue; const h = r(104, 118), c = mix(0xa87848, 0x7e664c, r()); out.push(P(set(new THREE.ExtrudeGeometry(new THREE.Shape([[-9, 3], [9, 3], [9, h], [0, h + 15], [-9, h]].map(q => new THREE.Vector2(...q))), { depth: 4, bevelEnabled: false }).rotateZ(r() < 0.06 ? r(-0.16, 0.16) : r(-0.02, 0.02)), i / n, 0, 3), c, WOOD)); }
        const posts = Math.round(len / 240); for (let i = 0; i <= posts; i++) out.push(P(set(brick(13, 128, 13, 0, 64, -8, 2), i / posts), 0x6f5236, WOOD)); for (const y of [34, 88]) for (let i = 0; i < posts; i++) out.push(P(set(boxAt(len / posts, 9, 5, 0, y + r(-1.5, 1.5), 0), (i + 0.5) / posts), 0x8a6844, WOOD));
    }
    // The gate, left open; the board with the rules
    for (const s of SIDES) { out.push(P(brick(24, 168, 24, s * 100, 84, -980, 3), 0x8a5a34, WOOD), P(turned([[17, 0], [17, 4], [6, 16], [0, 18]], 4).rotateY(Math.PI / 4).translate(s * 100, 168, -980), 0x9f2b24, WOOD)); for (let i = 0; i < 5; i++) out.push(P(boxAt(11, 92 + 12 * Math.sin((i + 0.5) / 5 * Math.PI), 4, 12 + i * 15, 56, 0).rotateY(s * 1.95 + (s > 0 ? 0 : Math.PI)).translate(s * 88, 0, -980), [0x3f9a55, 0x4faa60][i % 2], WOOD)); for (const y of [30, 84]) out.push(P(boxAt(82, 8, 4, 42, y, 3).rotateY(s * 1.95 + (s > 0 ? 0 : Math.PI)).translate(s * 88, 0, -980), 0x2f7a44, WOOD)); }
    for (const x of [205, 315]) out.push(P(tubeY(4, 4, 150, 10).translate(x, 75, -950), worn(0x2f74c0), PLASTIC)); out.push(P(brick(128, 78, 5, 260, 112, -950, 2), 0x8a5a34, WOOD));
    // A carpet beater's frame, the real playground of every Polish yard, and a lamp post
    for (const z of [300, 440]) out.push(P(tubeY(5, 5, 150, 12).translate(965, 75, z), worn(0x6a7078), PLASTIC)); for (const y of [92, 148]) out.push(P(tubeZ(4.4, 4.4, 144, 12).translate(965, y, 370), worn(0x6a7078), PLASTIC));
    out.push(P(turned([[17, 0], [15, 6], [8, 12], [6, 40], [5, 250]], 16).translate(-960, 0, -905), 0x3a4a44, METAL), P(pipe([[-960, 246, -905], [-958, 276, -900], [-938, 288, -884], [-922, 278, -872]], 3.4, 8, 20), 0x3a4a44, METAL), P(turned([[17, 0], [16, 4], [7, 13], [3, 17]], 16).translate(-922, 262, -872), 0x3a4a44, METAL), P(ball(9, 1, 0.8, 1).translate(-922, 262, -872), 0xffe0a0, LAMP));
    const m = new THREE.Mesh(look(out, { tile: 40, dirt: [0, 40, 0x5c6a3a] }), lookMaterial()); m.position.y = F; m.castShadow = m.receiveShadow = true; group.add(m);
    const rules = canvasTexture(512, 310, (c, w, h) => { c.fillStyle = '#f4ecd6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2f7a44'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#9f2b24'; c.textAlign = 'center'; c.font = '700 54px Georgia, serif'; c.fillText('PLAC ZABAW', w / 2, 76); c.fillStyle = '#33302a'; c.font = '24px Georgia, serif'; ['1. Zjeżdżamy nogami do przodu.', '2. Na huśtawce czekamy na swoją kolej.', '3. Os nie drażnimy. ZWŁASZCZA królowej.', '4. Po zmroku do domu.'].forEach((s, i) => c.fillText(s, w / 2, 126 + i * 38, w - 60)); });
    rules.colorSpace = THREE.NoColorSpace; group.add(sheet(118, 70, surface(rules, 0.8), 260, 112, -946.6, { rx: 0 }));
}

export function buildYard(group) {
    const trees = planted();
    ground(group, trees); fields(group); village(group); fence(group); woods(group, trees); tufts(group);
}
