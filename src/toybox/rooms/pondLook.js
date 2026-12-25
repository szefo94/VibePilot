/**
 * The frozen pond as it lies there before anything moves: the ice with the lines of the match on it, the dark water below, snowy banks with reeds, willows
 * and a wood behind them, the old jetty, a boat that froze in, the goal. What moves is in pondModels.js; the measures are those of pondMap.js.
 *
 *   buildPond   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   ice         what the ice lets through, read by its shader in every frame: { lamps: [Vector3 × 4]: x, z and the radius in which it is clear,
 *               hole: { value }: how far the hole is open, 0 … 1, new: { value }: how much of it is fresh ice again, 0 … 1 }
 *   onlyAbove(material)      for the snow: where there is none, one looks through the ice
 *
 * Every y is measured from the ice. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, contactShadows, cushion, cyl, glows, inside, noise, put, speckle, stream, surface, sheet, tube } from '../../world/roomKit.js';
import { FACE_OFF, GOAL, HOLE, JETTY, POND, POST, TREES } from './pondMap.js';

const F = groundLevel, TAU = Math.PI * 2, WHITE = 0xf3f7ff, OAK = 0x7a5a40, GREY = 0x8d8078, BARK = 0x54423a, RED = 0xd23a32, CREAM = 0xf0e8d8, DARK = 0x2a303a, REED = 0xb99a5c, PINE = 0x2c4a48;
export const ice = { lamps: null, hole: { value: 0 }, fresh: { value: 0 } };

// --- Ice and water ---------------------------------------------------------------------------------------------------------------------------------
function surfaceOf(group) {
    const { a: A, b: B } = POND, W = A * 2 + 40, D = B * 2 + 40; ice.lamps = [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 0)); ice.hole.value = ice.fresh.value = 0;
    const map = canvasTexture(2048, Math.round(2048 * D / W), (c, w, h) => {
        const r = stream(23), k = w / W, U = x => (x + W / 2) * k, T = z => (z + D / 2) * k; const g = c.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * 0.52); g.addColorStop(0, '#9fc3de'); g.addColorStop(0.7, '#b4d2e8'); g.addColorStop(1, '#dcebf6'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 240; i++) { c.fillStyle = `rgba(${i % 2 ? '238,248,255' : '104,150,190'},${r(0.03, 0.12)})`; c.beginPath(); c.ellipse(r(0, w), r(0, h), r(30, 190), r(16, 80), r(0, 3), 0, TAU); c.fill(); }
        speckle(c, w, h, r, 1800, ['rgba(255,255,255,0.35)', 'rgba(255,255,255,0.18)'], 1, 4); // (bubbles that froze on their way up)
        // Old cracks, healed long ago, and what skates have left
        for (let i = 0; i < 34; i++) { let x = r(0, w), y = r(0, h), a = r(0, TAU); c.strokeStyle = `rgba(246,252,255,${r(0.25, 0.6)})`; c.lineWidth = r(1, 3.4); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 9; j++) { a += r(-0.5, 0.5); c.lineTo(x += Math.cos(a) * r(20, 70), y += Math.sin(a) * r(20, 70)); } c.stroke(); }
        for (let i = 0; i < 190; i++) { const x = U(r(0, 520)), y = T(r(-220, 220)), q = r(40, 170), a = r(0, TAU); c.strokeStyle = `rgba(255,255,255,${r(0.15, 0.4)})`; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, q, a, a + r(0.3, 1)); c.stroke(); }
        // The lines of the match: somebody has drawn them with paint and a broom
        c.lineCap = 'round'; const line = (color, wd, f) => { c.strokeStyle = color; c.lineWidth = wd * k; c.beginPath(); f(); c.stroke(); }; line('rgba(210,58,50,0.75)', 6, () => { c.moveTo(U(GOAL.x), T(-190)); c.lineTo(U(GOAL.x), T(190)); }); line('rgba(47,111,192,0.7)', 7, () => { c.moveTo(U(FACE_OFF.x), T(-260)); c.lineTo(U(FACE_OFF.x), T(260)); }); line('rgba(47,111,192,0.7)', 5, () => c.arc(U(FACE_OFF.x), T(FACE_OFF.z), 74 * k, 0, TAU)); c.fillStyle = 'rgba(47,111,192,0.8)'; c.beginPath(); c.arc(U(FACE_OFF.x), T(FACE_OFF.z), 7 * k, 0, TAU); c.fill(); c.fillStyle = 'rgba(90,160,220,0.5)'; c.beginPath(); c.arc(U(GOAL.x), T(0), 92 * k, Math.PI / 2, Math.PI * 1.5); c.fill(); line('rgba(210,58,50,0.7)', 4, () => c.arc(U(GOAL.x), T(0), 92 * k, Math.PI / 2, Math.PI * 1.5));
    });
    const shape = new THREE.Shape(); shape.absellipse(0, 0, A + 2, B + 2, 0, TAU, false); const geo = new THREE.ShapeGeometry(shape, 90), uv = geo.attributes.uv, P = geo.attributes.position; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / W + 0.5, P.getY(i) / D + 0.5); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.46, metalness: 0, transparent: true, opacity: 0.9 });
    mat.onBeforeCompile = s => {
        s.uniforms.uLamp = { value: ice.lamps }; s.uniforms.uHole = ice.hole; s.uniforms.uFresh = ice.fresh;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vIce;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIce = position.xz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vIce; uniform vec3 uLamp[4]; uniform float uHole; uniform float uFresh;').replace('#include <map_fragment>', `#include <map_fragment>
            float clear = 0.0; for (int i = 0; i < 4; i++) clear = max(clear, 1.0 - smoothstep(uLamp[i].z * 0.55, uLamp[i].z + 0.01, distance(vIce, uLamp[i].xy)));
            diffuseColor.a = mix(diffuseColor.a, 0.42, clear); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.72, 0.74), clear * 0.4);
            vec2 q = (vIce - vec2(${HOLE.x.toFixed(1)}, ${HOLE.z.toFixed(1)})) / vec2(${HOLE.a.toFixed(1)}, ${HOLE.b.toFixed(1)}); float a = atan(q.y, q.x), e = length(q) + 0.028 * sin(a * 9.0) + 0.02 * sin(a * 23.0 + 1.0) + 0.012 * sin(a * 41.0);
            if (uHole > 0.0) { float skin = step(1.0 - e, uFresh * 1.05); if (e < uHole && skin < 0.5) discard; if (e < uHole) { diffuseColor.rgb = vec3(0.72, 0.86, 0.95) + 0.08 * sin(vIce.x * 0.11) * sin(vIce.y * 0.09); diffuseColor.a = 0.74; } else diffuseColor.rgb = mix(vec3(0.95, 0.98, 1.0), diffuseColor.rgb, smoothstep(0.0, 0.07, e - uHole)); }`);
    };
    const top = new THREE.Mesh(geo, mat); top.position.y = F; top.receiveShadow = true; top.renderOrder = 1; group.add(top);
    // Below it: water that gets darker, weeds, stones, a boot
    const bed = canvasTexture(1024, 800, (c, w, h) => { const r = stream(8), g = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.56); g.addColorStop(0, '#0d2c42'); g.addColorStop(0.6, '#14405a'); g.addColorStop(1, '#2f6a78'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) { c.fillStyle = ['rgba(20,70,80,0.4)', 'rgba(8,24,40,0.45)', 'rgba(60,110,100,0.25)'][i % 3]; c.beginPath(); c.ellipse(r(0, w), r(0, h), r(10, 60), r(6, 30), r(0, 3), 0, TAU); c.fill(); } });
    const low = new THREE.Mesh(geo.clone(), new THREE.MeshStandardMaterial({ map: bed, roughness: 1, emissive: 0x0a2230 })); low.position.y = F - 78; group.add(low); const deep = []; const r = stream(4);
    for (let i = 0; i < 90; i++) { const a = r(0, TAU), q = Math.sqrt(r(0.05, 0.96)), x = Math.sin(a) * q * A, z = Math.cos(a) * q * B; if (i % 4) { const l = r(24, 50); deep.push(put(tube([[0, 0, 0], [r(-6, 6), l * 0.5, r(-6, 6)], [r(-16, 16), l, r(-16, 16)]], r(1.4, 3), 8, 5), [0x2f6a4a, 0x3f7a4a, 0x24584a][i % 3], x, -78, z)); } else deep.push(put(ball(r(7, 18), 12), [0x4a6070, 0x3a5060][i % 2], x, -76, z, { sy: 0.6 })); }
    const weeds = new THREE.Mesh(bake(deep), kitMaterial({ flatShading: false, roughness: 0.9, side: THREE.DoubleSide })); group.add(weeds);
}

/** Nothing of a mesh with this material is drawn where it lies lower than its own origin. */
export function onlyAbove(material) { material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <map_fragment>', 'if (vHigh < 0.1) discard;\n#include <map_fragment>'); }; }

// --- Round it ----------------------------------------------------------------------------------------------------------------------------------------
const bankAt = (x, z) => { const k = Math.hypot(x / POND.a, z / POND.b); return k < 0.99 ? -4 : 20 * Math.min(1, (k - 0.99) * 9) + 26 * Math.min(1, Math.max(0, k - 1.08) * 1.6) * (0.5 + noise(x / 170 + 9, z / 170)) + Math.max(0, k - 1.9) * 60 * noise(x / 600 + 3, z / 600); };
function land(group, matt, white, lights) {
    const M = 144, rings = [0.97, 0.99, 1.005, 1.03, 1.07, 1.12, 1.2, 1.32, 1.5, 1.8, 2.2, 2.8, 3.6, 4.8, 6.4], P = [], C = [], I = []; rings.forEach((k, j) => { for (let i = 0; i <= M; i++) { const a = i / M * TAU, x = Math.sin(a) * k * POND.a, z = Math.cos(a) * k * POND.b, q = 0.9 + 0.1 * noise(x / 130 + 3, z / 130); P.push(x, F + bankAt(x, z), z); C.push(q * 0.93, q * 0.96, q); if (j && i < M) { const e = j * (M + 1) + i, d = e - M - 1; I.push(d, e, d + 1, d + 1, e, e + 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const snow = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, emissive: 0x10162a, side: THREE.DoubleSide })); snow.receiveShadow = true; group.add(snow);
    const r = stream(61); // reeds in clumps, each with a cap of snow
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r(-0.1, 0.1), k = 1.0; if (Math.abs(Math.sin(a) * POND.a + 120) < 110 && Math.cos(a) < 0) continue; for (let j = 0; j < 9; j++) { const b = a + r(-0.05, 0.05), q = k + r(-0.012, 0.03), x = Math.sin(b) * q * POND.a, z = Math.cos(b) * q * POND.b, h = r(42, 84), lean = r(-0.16, 0.16); matt.push(put(cyl(0.8, 1.3, h, 5), REED, x, h / 2, z, { rz: lean })); if (j % 2) { matt.push(put(cyl(2.7, 2.7, 15, 9), 0x6a4028, x - Math.sin(lean) * h * 0.5, h - 4, z, { rz: lean })); white.push(put(ball(3.2, 8), WHITE, x - Math.sin(lean) * h * 0.55, h + 5, z, { sy: 0.7 })); } } }
    TREES.forEach(([x, z, s], i) => { // willows: a thick trunk, a head, whips that hang down
        const y = bankAt(x, z), t = inside(matt, x, y, z, { ry: i * 1.3 }), v = inside(white, x, y, z, { ry: i * 1.3 }); t(cyl(13 * s, 20 * s, 104 * s, 14), BARK, 0, 50 * s, 0); t(ball(24 * s, 16), BARK, 0, 106 * s, 0, { sy: 0.8 }); v(ball(23 * s, 14), WHITE, 0, 118 * s, 0, { sy: 0.5 }); t(ball(6 * s, 10), 0x2a201c, 0, 62 * s, 17 * s, { sy: 1.5, sz: 0.3 });
        for (let k = 0; k < 17; k++) { const a = k * 2.4, l = (54 + k % 5 * 13) * s, dx = Math.sin(a), dz = Math.cos(a), top = (150 + k % 4 * 16) * s; t(tube([[dx * 12 * s, 112 * s, dz * 12 * s], [dx * l * 0.6, top, dz * l * 0.6], [dx * l, top - 22 * s, dz * l], [dx * l * 1.18, (76 - k % 3 * 16) * s, dz * l * 1.18]], (2.7 - k % 3 * 0.5) * s, 14, 5), k % 2 ? 0x8a6a48 : 0x74583e); v(tube([[dx * 14 * s, 116 * s, dz * 14 * s], [dx * l * 0.6, top + 3, dz * l * 0.6], [dx * l * 0.96, top - 17 * s, dz * l * 0.96]], 2 * s, 9, 5), WHITE); }
    });
    for (let i = 0; i < 90; i++) { const a = i / 90 * TAU + r(-0.03, 0.03), k = r(1.75, 2.7), x = Math.sin(a) * k * POND.a, z = Math.cos(a) * k * POND.b, s = r(0.8, 1.6), y = bankAt(x, z); if (i % 15 === 4) continue; for (let j = 0; j < 4; j++) { matt.push(put(new THREE.ConeGeometry((54 - j * 11) * s, 72 * s, 9), PINE, x, y + (52 + j * 42) * s, z, { ry: j + i })); white.push(put(new THREE.ConeGeometry((45 - j * 10) * s, 40 * s, 9), WHITE, x, y + (72 + j * 42) * s, z, { ry: j + i + 0.3 })); } matt.push(put(cyl(7 * s, 9 * s, 50 * s, 8), BARK, x, y + 16 * s, z)); }
    for (const [i, [x, z, ry]] of [[-1290, 620, 1.9], [1180, 900, -2.3], [700, -1250, 0.2]].entries()) { // houses with a light on
        const y = bankAt(x, z), t = inside(matt, x, y, z, { ry }), v = inside(white, x, y, z, { ry }), l = inside(lights, x, y, z, { ry }); t(block(170, 100, 130), [0xd8b48a, 0xb86a50, 0x8aa0a8][i], 0, 50, 0); t(profile([[-80, 0], [80, 0], [0, 86]], 166, 1), 0x6a4038, 0, 100, 0, { ry: Math.PI / 2 }); for (const s of [-1, 1]) v(cushion(186, 12, 122, 5), WHITE, 0, 146, s * 42, { rx: s * 0.82 }); t(block(20, 50, 20), 0x8a5a48, 44, 176, 14); v(cushion(24, 8, 24, 3), WHITE, 44, 204, 14); for (const q of [-46, 0, 46]) l(cushion(24, 30, 3, 1), 0xffd27a, q, 56, 66); t(cushion(28, 60, 4, 1), 0x4a2c20, 74, 30, 66);
    }
}
function things(group, matt, white, wood, lights) {
    // The jetty, or what is left of it, and the one post that still stands before it
    const { x, z, w, d, h } = JETTY, r = stream(3); for (let i = 0; i < 9; i++) { if (i === 7) continue; const q = z - d / 2 + 10 + i * d / 9; wood.push(put(cushion(w, 5, 17, 1.4), i % 2 ? OAK : GREY, x + r(-3, 3), h, q, { ry: r(-0.05, 0.05) })); if (i % 3 !== 1) white.push(put(cushion(w - 6, 5, 16, 2.4), WHITE, x, h + 3.6, q)); } for (const s of [-1, 1]) { wood.push(put(cushion(6, 6, d, 1.4), OAK, x + s * w * 0.36, h - 5, z)); for (const q of [-0.44, 0, 0.44]) wood.push(put(cyl(6, 7, h + 16, 12), BARK, x + s * w * 0.42, h / 2 + 2, z + q * d)); }
    wood.push(put(cyl(POST.r - 2, POST.r, POST.h, 20), OAK, POST.x, POST.h / 2, POST.z)); for (const [y, c] of [[POST.h * 0.62, CREAM], [POST.h * 0.72, RED], [POST.h * 0.82, CREAM]]) wood.push(put(cyl(POST.r - 1, POST.r - 0.8, 8, 20), c, POST.x, y, POST.z)); white.push(put(ball(POST.r + 1, 16), WHITE, POST.x, POST.h, POST.z, { sy: 0.6 })); wood.push(put(new THREE.TorusGeometry(POST.r + 1.4, 1.8, 8, 26), DARK, POST.x, 17, POST.z, { rx: Math.PI / 2 }));
    // The goal, with a real net
    const net = canvasTexture(256, 256, (c, q) => { c.clearRect(0, 0, q, q); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * q / 8, 0); c.lineTo(i * q / 8, q); c.moveTo(0, i * q / 8); c.lineTo(q, i * q / 8); c.stroke(); } }), { half: H, deep: G, h: Y } = GOAL, mesh = new THREE.MeshStandardMaterial({ map: net, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1 });
    for (const s of [-1, 1]) { wood.push(put(cyl(4.4, 4.4, Y, 16), RED, GOAL.x, Y / 2, s * (H + 5)), put(tube([[GOAL.x, Y, s * (H + 5)], [GOAL.x + G * 0.5, Y * 0.9, s * (H + 3)], [GOAL.x + G, Y * 0.45, s * (H + 1)], [GOAL.x + G, 2, s * (H + 1)]], 2.2, 18, 8), CREAM, 0, 0, 0)); const m = sheet(G, Y * 0.8, mesh, GOAL.x + G / 2, Y * 0.4, s * (H + 2), { rx: 0 }); group.add(m); } wood.push(put(cyl(4.4, 4.4, H * 2 + 18, 16), RED, GOAL.x, Y, 0, { rx: Math.PI / 2 }), put(cyl(2.2, 2.2, H * 2 + 2, 10), CREAM, GOAL.x + G, 3, 0, { rx: Math.PI / 2 })); group.add(sheet(H * 2, Y * 0.5, mesh, GOAL.x + G, Y * 0.25, 0, { rx: 0, ry: Math.PI / 2 }), sheet(H * 2, G * 1.12, mesh, GOAL.x + G / 2, Y * 0.72, 0, { rx: 0.9, ry: Math.PI / 2 })); white.push(put(cushion(9, 5, H * 2 + 14, 2.2), WHITE, GOAL.x, Y + 4.6, 0));
    // A board that says what was to happen today, a bench, a boat
    const sign = canvasTexture(512, 300, (c, a, b) => { c.fillStyle = '#f7ecd0'; c.fillRect(0, 0, a, b); c.strokeStyle = '#2f5fa8'; c.lineWidth = 12; c.strokeRect(12, 12, a - 24, b - 24); c.textAlign = 'center'; c.fillStyle = '#c8402f'; c.font = '700 74px Georgia, serif'; c.fillText('DZIŚ MECZ', a / 2, 108); c.fillStyle = '#2a303a'; c.font = '700 44px Georgia, serif'; c.fillText('staw, godz. 17', a / 2, 176); c.font = 'italic 36px Georgia, serif'; c.fillText('kto łowi, ten nie gra', a / 2, 242); });
    const sx = 330, sz = -566; group.add(sheet(104, 61, surface(sign, 0.9), sx, 62, sz + 4, { rx: 0 })); for (const s of [-1, 1]) wood.push(put(cyl(3, 3.4, 94, 10), OAK, sx + s * 44, 44, sz)); white.push(put(cushion(112, 7, 9, 3), WHITE, sx, 95, sz + 2)); wood.push(put(cushion(108, 64, 3, 1), OAK, sx, 62, sz + 1));
    let t = inside(wood, -700, 6, -230, { ry: 0.5, rz: 0.12 }), v = inside(white, -700, 6, -230, { ry: 0.5, rz: 0.12 }); t(new THREE.SphereGeometry(1, 26, 12, 0, TAU, Math.PI / 2, Math.PI / 2), 0x2f6f8a, 0, 26, 0, { sx: 34, sy: 26, sz: 84 }); t(new THREE.TorusGeometry(1, 0.05, 8, 40), CREAM, 0, 26, 0, { rx: Math.PI / 2, sx: 34, sy: 84, sz: 40 }); for (const q of [-30, 14]) t(cushion(58, 4, 14, 1.4), OAK, 0, 21, q); v(ball(1, 18), WHITE, 0, 20, 0, { sx: 28, sy: 9, sz: 72 });
    t = inside(wood, 560, 24, 470, { ry: -2.3 }); v = inside(white, 560, 24, 470, { ry: -2.3 }); for (const q of [-6, 0, 6]) t(cushion(80, 3, 5, 1), OAK, 0, 22, q); for (const y of [32, 39]) t(cushion(80, 5, 3, 1), OAK, 0, y, -10); for (const s of [-1, 1]) t(cushion(5, 40, 20, 1.6), DARK, s * 32, 18, -2); v(cushion(78, 6, 16, 2.6), WHITE, 0, 26, 0); t(cushion(24, 18, 14, 3), 0x3a78b8, 22, 36, 0); t(cyl(5, 5, 15, 14), RED, -20, 35, 0); // somebody's rucksack and flask
    // Skates hung over the jetty, a broom, a bucket for the ice fisher
    t = inside(wood, x + 30, h, z + d / 2 - 26); t(cyl(9, 8, 16, 18), 0x7a8a98, -10, 11, 0); t(cyl(1.2, 1.2, 70, 8), 0xc99a5c, 10, 24, 6, { rz: 0.4, rx: 0.2 }); t(new THREE.ConeGeometry(8, 18, 12), 0xd8b45a, 24, -8, 0, { rz: 0.4 });
    // Coloured bulbs from willow to willow: somebody had made it pretty
    for (const [a, b] of [[[720, 560], [900, 150]], [[900, 150], [860, -420]]]) { const pts = Array.from({ length: 13 }, (_, i) => { const k = i / 12; return [a[0] + (b[0] - a[0]) * k, 190 - 66 * Math.sin(k * Math.PI), a[1] + (b[1] - a[1]) * k]; }); wood.push(put(tube(pts, 0.9, 40, 5), DARK, 0, 0, 0)); pts.forEach((q, i) => { if (i && i < 12) lights.push(put(ball(5, 12), [0xff6a50, 0xffd060, 0x6ad0a0, 0x6aa8ff][i % 4], q[0], q[1] - 6, q[2])); }); }
}

export function buildPond(arena) {
    const group = new THREE.Group(), matt = [], white = [], wood = [], lights = []; surfaceOf(group); land(group, matt, white, lights); things(group, matt, white, wood, lights);
    for (const [parts, look] of [[matt, { roughness: 0.92 }], [white, { roughness: 0.96, emissive: 0x141a2c }], [wood, { roughness: 0.7 }]]) { const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, metalness: 0.02, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    group.add(new THREE.Mesh(bake(lights), new THREE.MeshBasicMaterial({ vertexColors: true }))); const shade = contactShadows(arena.solids.filter(s => !s.id.startsWith('tree'))); shade.renderOrder = 2; group.add(shade); group.add(glows([{ at: [780, 2, 60], w: 420, h: 620, color: 0xffb070, k: 0.12, rx: -Math.PI / 2 }]));
    group.traverse(o => { if (o.isMesh) o.userData.noHit = true; }); return { group, blades: null };
}
