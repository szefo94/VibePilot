/**
 * What moves in the tree house by itself: oak leaves in the evening wind, the light that falls in when a shutter opens and the dust in it, the paper
 * lantern, fairy lights, an owl in the trunk, a ladybird, a leaf coming down. None of it is solid and no shot hits it; treehousePlay.js steps it.
 *
 *   foliage(map)             the leaves, in two meshes: in the room, and outside its windows and hatch. Part of the room (treehouseLook.js)
 *   treehouseThings(scene)   → { step(s, open) }: `s` seconds of the mission; `open`: how far each of the three shutters is, 0 … 1
 *
 * The leaves are cards out of one picture (treehousePaint.js sprig). Every y is measured from the floor. Nothing three.js is built when this
 * module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { plane } from '../../player/plane.js';
import { canvasTexture, cushion, glows, stream, tube } from '../../world/roomKit.js';
import { ball, lathe } from './treehouseClutter.js';
import { HALL, HUT, OPEN, TRUNK, WINDOWS } from './treehouseMap.js';

const TAU = Math.PI * 2, F = groundLevel, INK = 0x1c1a1c, BRASS = 0xc79a48, RED = 0xc4402f, WIRE = 0x2c4034;
const wind = { value: 0 }, SUN = [0.7, -0.42, -0.24]; // (the way the light goes: against sunDir of treehouseMap.js)
const drift = (material, glsl, key) => { material.onBeforeCompile = shader => { shader.uniforms.uWind = wind; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${glsl}`); }; material.customProgramCacheKey = () => `treehouse-${key}`; return material; };

// --- Leaves -----------------------------------------------------------------------------------------------------------------
export function foliage(map) {
    const card = new THREE.PlaneGeometry(1, 1, 2, 3).translate(0, 0.5, 0), p = card.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.16 * p.getY(i) ** 2 - 0.5 * p.getX(i) ** 2); card.computeVertexNormals();
    const inner = [], outer = [], r = stream(23), Y = new THREE.Vector3(0, 1, 0), add = (list, x, y, z, dir, s, tone) => list.push({ x, y, z, dir, s, tone, roll: r(0, TAU) });
    // On the branch, but for the nest and the way to it; where the trunk leaves the room; creeping in at two corners
    for (let i = 0; inner.length < 46 && i < 300; i++) { const k = r(), a = r(0, TAU), q = r(4, 34), x = 392 + k * 116 + Math.cos(a) * q, y = 462 + k * 96 + r(-16, 40), z = 300 + k * 176 + Math.sin(a) * q; if (Math.hypot(x - HUT.nest[0], z - HUT.nest[2]) < 78 || x > HALL.x - 26 || z > HALL.z - 26) continue; add(inner, x, y, z, [Math.cos(a), r(-0.2, 0.9), Math.sin(a)], r(46, 68), r()); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = TRUNK.r + r(-4, 6); add(inner, TRUNK.x + Math.cos(a) * q, HALL.h - r(6, 30), TRUNK.z + Math.sin(a) * q, [Math.cos(a), r(-0.9, -0.1), Math.sin(a)], r(44, 62), r()); }
    for (let i = 0; i < 56; i++) { const e = i % 2, along = r(0, 1) ** 1.6 * 210, down = r(0, 1) ** 1.3 * 230 * (1 - along / 260), wall = i % 4 < 2; const [x, z, dx, dz] = e ? (wall ? [HALL.x - 5, -HALL.z + 8 + along, -0.5, 0.2] : [HALL.x - 8 - along, -HALL.z + 5, 0.2, 0.5]) : (wall ? [-HALL.x + 5, HALL.z - 8 - along, 0.5, 0.2] : [-HALL.x + 8 + along, HALL.z - 5, 0.2, -0.5]); add(inner, x, HALL.h - 12 - down, z, [dx, -0.9, dz], r(26, 40), r()); }
    for (const { at, ry } of WINDOWS) for (let i = 0; i < 15; i++) { const u = i % 3 === 2 ? r(-1, 1) : (i % 2 ? 1 : -1) * r(0.8, 1.1), v = i % 3 === 2 ? r(0.85, 1.15) : r(-0.9, 1.1), back = r(34, 150), x = u * (OPEN.w / 2 + back * 0.34), y = OPEN.y + v * (OPEN.h / 2 + back * 0.2); add(outer, at[0] + Math.cos(ry) * x - Math.sin(ry) * back, y, at[2] - Math.sin(ry) * x - Math.cos(ry) * back, [-Math.cos(ry) * u, r(-0.9, 0.1), Math.sin(ry) * u], r(70, 110), r()); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, y = r(-260, -70), q = 84 - y * 0.24; add(outer, HUT.hatch[0] + Math.cos(a) * q, y, HUT.hatch[2] + Math.sin(a) * q, [-Math.cos(a), r(-0.1, 0.5), -Math.sin(a)], r(70, 110), r()); }
    const leaf = drift(new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0x1a2408 }), 'vec3 foot = instanceMatrix[3].xyz; float gust = sin(uWind * 1.1 + foot.x * 0.01) + 0.5 * sin(uWind * 2.7 + foot.z * 0.03); transformed.z += position.y * position.y * 0.09 * gust; transformed.x += position.y * 0.035 * sin(uWind * 1.9 + foot.y * 0.05 + foot.z);', 'leaf');
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), v = new THREE.Vector3(), d = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), AUTUMN = new THREE.Color(1.9, 1.05, 0.5);
    return [inner, outer].map((list, k) => { const m = new THREE.InstancedMesh(card, leaf, list.length); list.forEach((o, i) => { Q.setFromUnitVectors(Y, d.set(...o.dir).normalize()).multiply(R.setFromAxisAngle(Y, o.roll)); m.setMatrixAt(i, M.compose(v.set(o.x, F + o.y, o.z), Q, S.setScalar(o.s))); C.setScalar(k ? 0.7 : 1.12); if (o.tone > 0.86) C.multiply(AUTUMN); else C.multiplyScalar(0.8 + 0.4 * o.tone); m.setColorAt(i, C); }); m.castShadow = !k; m.frustumCulled = false; return m; });
}

// --- Light ------------------------------------------------------------------------------------------------------------------
/** A soft-edged sheet of light over a grid: at(u, v) → [x, y, z], k(u, v) → how bright. */
function light(list, color) {
    const pos = [], col = [], c = new THREE.Color(color), N = 8; for (const { at, k } of list) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const u = (i + a) / N, v = (j + b) / N, [x, y, z] = at(u, v), q = k(u, v); pos.push(x, F + y, z); col.push(c.r * q, c.g * q, c.b * q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 2; m.userData.noHit = true; return m;
}
const rim = t => Math.min(1, Math.min(t, 1 - t) * 5) ** 1.5;
/** What the open window i throws into the room: the sun through the west one in shafts, the sky through the others. */
function beams(i) {
    const { at: [wx, wy, wz], ry } = WINDOWS[i]; if (i) { const n = [Math.sin(ry), Math.cos(ry)]; return light([{ at: (u, v) => [wx + n[0] * (20 + v * 330) + n[1] * (u - 0.5) * (260 + v * 200), 1.2, wz + n[1] * (20 + v * 330) + n[0] * (u - 0.5) * (260 + v * 200)], k: (u, v) => 0.16 * rim(u) * rim(v) }], [0, 0xffb08a, 0xb9a6d8][i]); }
    const go = (y, z, t) => [wx + SUN[0] * t, y + SUN[1] * t, z + SUN[2] * t], down = y => y / -SUN[1], list = []; for (let q = 0; q < 5; q++) list.push({ at: (u, v) => { const y = wy + (v - 0.5) * OPEN.h; return go(y, wz + (q / 4 - 0.5) * OPEN.w * 0.92, u * down(y)); }, k: (u, v) => 0.06 * rim(v) * (1 - 0.75 * u) }); for (let q = 0; q < 3; q++) list.push({ at: (u, v) => { const y = wy + (q / 2 - 0.5) * OPEN.h * 0.8; return go(y, wz + (v - 0.5) * OPEN.w, u * down(y)); }, k: (u, v) => 0.05 * rim(v) * (1 - 0.75 * u) });
    list.push({ at: (u, v) => { const y = wy + (u - 0.5) * OPEN.h, [x, , z] = go(y, wz + (v - 0.5) * OPEN.w, down(y)); return [x, 1.4, z]; }, k: (u, v) => 0.42 * rim(u) * rim(v) }); return light(list, 0xffbe70);
}
/** Blades of light through the widest chinks of the west wall; they are there from the start. */
const chinks = () => light([[520, -330], [470, -420], [548, 260], [180, 180], [236, -40], [330, 330], [150, -250]].map(([y, z], i) => ({ at: (u, v) => [-HALL.x + 4 + SUN[0] * u * 520, y + SUN[1] * u * 520, z + (v - 0.5) * (90 + i % 3 * 40) + SUN[2] * u * 520], k: (u, v) => 0.15 * rim(v) * (1 - u) ** 1.2 })), 0xffc47c);
function motes() {
    const r = stream(71), pos = []; for (let i = 0; i < 150; i++) { const t = r(0, 860); pos.push(-HALL.x + SUN[0] * t, F + 380 + r(-95, 95) + SUN[1] * t, 60 + r(-115, 115) + SUN[2] * t); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Points(g, drift(new THREE.PointsMaterial({ map: canvasTexture(32, 32, c => { const q = c.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#bbb'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, 32, 32); }), color: 0xffdf9e, size: 5, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }), 'transformed += vec3(18.0, 12.0, 18.0) * sin(uWind * vec3(0.21, 0.17, 0.19) + position.zxy * 0.7);', 'motes')); m.frustumCulled = false; m.userData.noHit = true; return m;
}

export function treehouseThings(scene) {
    const root = new THREE.Group(), matt = kitMaterial({ flatShading: false, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }), add = (parts, x = 0, y = 0, z = 0, into = root, material = matt) => { const m = new THREE.Mesh(bake(parts), material); m.position.set(x, y, z); m.userData.noHit = true; into.add(m); return m; };
    const shafts = [0, 1, 2].map(beams), dust = motes(); root.add(...shafts, chinks(), dust);
    // The paper lantern, lit from inside
    const paper = kitMaterial({ flatShading: false, roughness: 1, metalness: 0, side: THREE.DoubleSide, emissive: 0x4a2608 }), lantern = new THREE.Group(); lantern.position.set(-280, F + 626, 90); root.add(lantern); const ribs = Array.from({ length: 29 }, (_, i) => { const t = 0.2 + i / 28 * (Math.PI - 0.4); return [Math.sin(t) * (i % 2 ? 42 : 37.4), -Math.cos(t) * 42 - 114]; });
    add([part(lathe(ribs, 34), 0xf2bf78)], 0, 0, 0, lantern, paper); add([part(new THREE.CylinderGeometry(0.9, 0.9, 72, 6), INK, { y: -36 }), ...[-72, -156].map(y => part(new THREE.CylinderGeometry(10, 10, 5, 22), RED, { y })), part(new THREE.TorusGeometry(42.4, 1.3, 6, 40), RED, { y: -114, rx: Math.PI / 2 }), part(new THREE.CylinderGeometry(1, 3.4, 26, 10), RED, { y: -172 }), part(ball(3.4, 10), BRASS, { y: -160 })], 0, 0, 0, lantern);
    // Fairy lights in swags from rafter to rafter, brighter and darker by turns
    const HUES = [0xffd27a, 0xff8f6a, 0xffb45a, 0xffe6ae, 0xf2a0c0], wire = [], bulbs = [[], []], halo = [[], []]; [[-548, -150], [548, 214]].forEach(([, z], row) => { const pts = []; for (let i = 0; i <= 64; i++) { const x = -560 + i * 17.5, k = ((x + 720) % 240) / 240; pts.push([x, 603 - 26 * Math.sin(k * Math.PI), z]); } wire.push(part(tube(pts, 1, 128, 4), WIRE)); for (let i = 2; i < 64; i += 5) { const [x, y] = pts[i], n = (i + row) % 2, hue = HUES[(i / 5 + row * 2 | 0) % 5]; wire.push(part(new THREE.CylinderGeometry(2, 2.4, 6, 8), WIRE, { x, y: y - 3, z })); bulbs[n].push(part(ball(4.4, 10), hue, { x, y: y - 9, z, sy: 1.35 })); for (const ry of [0, Math.PI / 2]) halo[n].push({ at: [x, y - 9, z], w: 58, h: 58, color: hue, k: 0.3, ry }); } });
    add(wire, 0, F); const lamps = [0, 1].map(n => { const m = add(bulbs[n], 0, F, 0, root, new THREE.MeshBasicMaterial({ vertexColors: true })), h = glows(halo[n]); h.userData.noHit = true; root.add(h); return { m, h }; });
    // The owl who gave the club its name. She looks after whoever flies by, and draws back from whoever comes too close
    const A = -2.2, owl = new THREE.Group(), head = new THREE.Group(), lids = new THREE.Group(), out = [Math.cos(A), Math.sin(A)], BROWN = 0x7a5232, FACE = 0xe2c79a; owl.rotation.y = Math.atan2(out[0], out[1]); root.add(owl); owl.add(head); head.position.y = 4;
    add([part(ball(17, 18), BROWN, { y: -14, sy: 1.1 }), ...Array.from({ length: 12 }, (_, i) => part(ball(3, 8), FACE, { x: (i % 4 - 1.5) * 6, y: -9 - Math.floor(i / 4) * 5, z: 15 - Math.abs(i % 4 - 1.5) * 1.8, sz: 0.4 }))], 0, 0, 0, owl);
    add([part(ball(15.5, 22), BROWN, { sy: 0.94 }), ...[-1, 1].flatMap(s => [part(ball(8.4, 18), FACE, { x: s * 6.4, y: 1, z: 9.4, sz: 0.6 }), part(ball(5.4, 16), 0xffc23a, { x: s * 6.2, y: 1.6, z: 12.6, sz: 0.55 }), part(ball(3, 12), INK, { x: s * 6, y: 1.6, z: 14.6, sz: 0.5 }), part(ball(0.9, 6), 0xffffff, { x: s * 6 + 1.2, y: 3, z: 16 }), part(new THREE.ConeGeometry(4, 13, 10), BROWN, { x: s * 10, y: 14, z: 2, rz: -s * 0.4 })]), part(new THREE.ConeGeometry(2.6, 8, 10), 0xd9882a, { y: -3.6, z: 15, rx: 2.6 })], 0, 0, 0, head);
    head.add(lids); add([-1, 1].map(s => part(ball(5.9, 16), 0x94683f, { x: s * 6.2, y: 1.6, z: 12.6, sz: 0.62 })), 0, 0, 0, lids);
    // The ladybird on the rail, the leaf that comes down
    const lady = add([part(ball(5, 14), 0xd8301f, { y: 3, sy: 0.7, sz: 1.15 }), part(ball(2.8, 10), INK, { y: 2.6, z: 5.4 }), part(cushion(0.6, 1, 10, 0.2), INK, { y: 6.2 }), ...[[2.6, 1], [-2.6, 1], [2.2, -3], [-2.2, -3]].map(([x, z]) => part(ball(1.2, 6), INK, { x, y: 5.6, z, sy: 0.5 }))], 0, F + 215.5, -HALL.z + 9), leaf = add([part(new THREE.SphereGeometry(9, 10, 6), 0xc98a34, { sy: 0.06, sx: 0.55 }), part(new THREE.CylinderGeometry(0.5, 0.5, 10, 4), 0x7a5230, { z: -11, rx: Math.PI / 2 })]);
    scene.add(root); let t = 0, back = 1, look = 0; const seat = new THREE.Vector3(TRUNK.x + out[0] * (TRUNK.r - 14), F + 374, TRUNK.z + out[1] * (TRUNK.r - 14));
    return { step(s, open) {
        t += s; wind.value = t; shafts.forEach((m, i) => { m.visible = open[i] > 0.02; m.material.opacity = open[i]; }); dust.visible = open[0] > 0.02; dust.material.opacity = 0.7 * open[0];
        lantern.rotation.set(0.05 * Math.sin(t * 0.9), 0, 0.07 * Math.sin(t * 0.7 + 1)); lamps.forEach(({ m, h }, i) => { const k = 0.8 + 0.2 * Math.sin(t * 1.6 + i * Math.PI); m.material.color.setScalar(k); h.material.opacity = k; });
        const dx = plane.position.x - seat.x, dz = plane.position.z - seat.z, turn = Math.atan2(dx, dz) - owl.rotation.y, a = Math.atan2(Math.sin(turn), Math.cos(turn)), near = Math.hypot(dx, dz) < 130; back += ((near ? 1 : 0) - back) * Math.min(1, s * 5); look += ((Math.abs(a) < 1.9 ? Math.max(-1.1, Math.min(1.1, a)) : 0.5 * Math.sin(t * 0.4)) - look) * Math.min(1, s * 3);
        owl.position.set(seat.x - out[0] * back * 34, seat.y - back * 6, seat.z - out[1] * back * 34); head.rotation.y = look; head.rotation.z = 0.16 * Math.sin(t * 0.5); lids.visible = near || t % 4.3 < 0.16;
        const w = (t * 0.045) % 2, there = w < 1; lady.position.x = -190 + 170 * (there ? w : 2 - w); lady.rotation.y = there ? Math.PI / 2 : -Math.PI / 2;
        const f = (t % 14) / 7; leaf.visible = f < 1.9; const g = Math.min(1, f); leaf.position.set(420 + 40 * Math.sin(f * 9) * (1 - g * 0.4), F + 470 * (1 - g) + 2, 250 - 60 * g + 24 * Math.cos(f * 7)); if (f < 1) leaf.rotation.set(0.7 * Math.sin(f * 11), f * 5, 0.8 * Math.cos(f * 9)); else { leaf.position.set(420 + 24 * Math.sin(9), F + 1.6, 190 + 24 * Math.cos(7)); leaf.rotation.set(0, 5, 0); }
    } };
}
