/**
 * What moves in the classroom by itself: the skull of Pan Kostek, the maples outside and their leaves coming down, dust in the sun, goldfish in the
 * cabinet, a sparrow on the window sill. None of it is solid and no shot hits it; classroomPlay.js steps it.
 *
 *   classroomThings(scene)   → { step(s, ringing) }: `s` seconds of the mission; `ringing`: the school bell is going
 *
 * How many leaves and motes there are follows the graphics level. Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { plane } from '../../player/plane.js';
import { canvasTexture, cushion, stream, tube } from '../../world/roomKit.js';
import { p } from '../models.js';
import { ball, lathe } from './atticClutter.js';
import { HALL } from './classroomMap.js';
import { maple } from './classroomPaint.js';
import { PANE, SUN, WINDOWS } from './classroomShell.js';
import { plainly, raw } from './lookKit.js';

const F = groundLevel, TAU = Math.PI * 2, BONE = 0xeee4c8, INK = 0x1c1a18, BARK = 0x6a5140, both = fn => [-1, 1].flatMap(fn);
const wind = { value: 0 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), short = a => Math.atan2(Math.sin(a), Math.cos(a));
const drift = (material, glsl, key) => { material.onBeforeCompile = shader => { shader.uniforms.uWind = wind; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${glsl}`); }; material.customProgramCacheKey = () => `classroom-${key}`; return material; };

/** Three maples by the wall: [x, z, which way they lean, how many leaves out of a hundred]. */
const TREES = [[850, -395, 0.3, 36], [930, 20, -0.2, 34], [840, 415, -0.35, 30]], LEAVES = [0xd98a2c, 0xe8b03c, 0xc8552a, 0xb8442c, 0xe0c050, 0xa8a048];
function trees(root, matt, few) {
    const wood = [], tips = [], r = stream(91);
    for (const [x, z, lean, share] of TREES) {
        const top = [x - 20, 330, z + lean * 90]; wood.push(p(tube([[x, F - 300, z], [x + 8, F - 60, z + lean * 20], [x - 6, F + 150, z + lean * 60], [top[0], F + top[1], top[2]]], 17, 18, 9), BARK));
        for (let i = 0; i < 9; i++) { const a = i * 2.4 + x, y = 120 + i * 30, l = 150 - i * 6, root0 = [x - 6 - i, y, z + lean * (50 + i * 5)], end = [root0[0] + Math.cos(a) * l * 0.75, y + 90 + (i % 3) * 34, root0[2] + Math.sin(a) * l], mid = root0.map((v, k) => (v + end[k]) / 2 + (k === 1 ? -14 : 0)); wood.push(p(tube([root0, mid, end].map(q => [q[0], F + q[1], q[2]]), 5.4, 10, 6), BARK)); tips.push({ end, mid, share: share / 9 }); }
    }
    root.add(Object.assign(new THREE.Mesh(bake(plainly(wood)), matt), { frustumCulled: false }));
    const spots = []; for (const { end, mid, share } of tips) for (let i = 0; i < share * few / 100; i++) { const k = r(0.2, 1.15), a = r(0, TAU), q = r(6, 58), at = end.map((v, n) => mid[n] + (v - mid[n]) * k); at[0] += Math.cos(a) * q; at[2] += Math.sin(a) * q; at[1] += r(-46, 40); if (at[0] > HALL.x + 78) spots.push({ at, a, s: r(52, 86) }); }
    const card = new THREE.PlaneGeometry(1, 1, 2, 2).translate(0, 0.5, 0), q = card.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.18 * q.getY(i) ** 2 - 0.4 * q.getX(i) ** 2); card.computeVertexNormals();
    const map = maple(), leaf = drift(new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0x3a2408, fog: false }), 'vec3 foot = instanceMatrix[3].xyz; transformed.z += position.y * position.y * 0.1 * (sin(uWind * 1.2 + foot.z * 0.012) + 0.5 * sin(uWind * 3.1 + foot.x * 0.05)); transformed.x += position.y * 0.05 * sin(uWind * 1.7 + foot.y * 0.04);', 'leaf');
    const m = new THREE.InstancedMesh(card, leaf, spots.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color();
    spots.forEach(({ at, a, s }, i) => { Q.setFromUnitVectors(Y, d.set(Math.cos(a), r(-0.8, 0.5), Math.sin(a)).normalize()).multiply(R.setFromAxisAngle(Y, r(0, TAU))); m.setMatrixAt(i, M.compose(new THREE.Vector3(at[0], F + at[1], at[2]), Q, S.setScalar(s))); m.setColorAt(i, c.copy(raw(LEAVES[Math.floor(r(0, 6))])).multiplyScalar(r(0.85, 1.25))); }); m.frustumCulled = false; root.add(m);
    // One leaf of the twig, for those that come down
    const one = new THREE.PlaneGeometry(1, 1), uv = one.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, 0.33 + uv.getX(i) * 0.34, 0.34 + uv.getY(i) * 0.32); const n = Math.round(few * 0.05), falling = new THREE.InstancedMesh(one, new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0x3a2408, fog: false }), n), ways = Array.from({ length: n }, (_, i) => { falling.setColorAt(i, raw(LEAVES[i % 6])); return [r(720, 980), r(-460, 460), r(0, 14), r(20, 32), r(0, TAU)]; }), E = new THREE.Euler(); falling.frustumCulled = false; root.add(falling);
    return t => { ways.forEach(([x, z, from, s, ph], i) => { const k = (t + from) % 14 / 14; falling.setMatrixAt(i, M.compose(d.set(x + 34 * Math.sin(k * 15 + ph), F + 520 - 800 * k, z + 46 * Math.cos(k * 11 + ph)), Q.setFromEuler(E.set(k * 16 + ph, k * 9, 0.7 * Math.sin(k * 20))), S.setScalar(s))); }); falling.instanceMatrix.needsUpdate = true; };
}
function dust(root, n) {
    const r = stream(92), pos = []; for (let i = 0; i < n; i++) { const y = r(PANE.y + 20, PANE.y + PANE.h - 20), t = r(20, y / SUN[1]); pos.push(HALL.x - SUN[0] * t, F + y - SUN[1] * t, WINDOWS[i % 2] + r(-130, 130) - SUN[2] * t); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const dot = canvasTexture(32, 32, c => { const q = c.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#999'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, 32, 32); });
    const m = new THREE.Points(g, drift(new THREE.PointsMaterial({ map: dot, color: 0xffe6b0, size: 4.4, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), 'transformed += vec3(16.0, 13.0, 16.0) * sin(uWind * vec3(0.23, 0.17, 0.19) + position.zxy * 0.7);', 'motes')); m.frustumCulled = false; root.add(m);
}

export function classroomThings(scene) {
    const root = new THREE.Group(), many = { high: 1, medium: 0.6 }[quality().name] ?? 0.35, matt = kitMaterial({ flatShading: false, roughness: 0.55, metalness: 0, side: THREE.DoubleSide }), wet = kitMaterial({ flatShading: false, roughness: 0.2, metalness: 0, side: THREE.DoubleSide });
    const add = (parts, x = 0, y = 0, z = 0, into = root, material = matt) => { const m = new THREE.Mesh(bake(plainly(parts)), material); m.position.set(x, y, z); into.add(m); return m; };
    const fall = trees(root, matt, 400 * many); dust(root, Math.round(170 * many));

    // The skull. It has been looking at the door for twenty years; now there is something better to look at
    const skull = new THREE.Group(), jaw = new THREE.Group(), REST = -0.6; skull.position.set(520, F + 388, -440); root.add(skull); skull.add(jaw); jaw.position.set(0, -9, -3);
    add([p(ball(22, 26), BONE, 0, 9, -4, { sy: 0.94, sz: 1.08 }), p(cushion(27, 17, 20, 6), BONE, 0, -4, 8), p(cushion(22, 9, 15, 3.6), 0xe4d8ba, 0, -12, 11), ...both(s => [p(ball(7.4, 18), INK, s * 8.4, 3, 16.4, { sz: 0.5, sy: 0.94 }), p(new THREE.TorusGeometry(7.6, 1.8, 8, 22), BONE, s * 8.4, 3, 18, { ry: s * 0.24 }), p(ball(1.5, 8), 0xfff4d0, s * 8.4, 3.4, 20.4), p(ball(5, 12), BONE, s * 14.4, -5, 12, { sy: 0.7 }), p(cushion(4, 3, 18, 1.4), 0xe4d8ba, s * 17, -5, 3)]), p(new THREE.ConeGeometry(3.4, 8, 3), INK, 0, -4.4, 18.4, { sz: 0.4 }), ...Array.from({ length: 8 }, (_, i) => p(cushion(2.3, 4.6, 2.4, 0.8), 0xfbf6e6, (i - 3.5) * 2.5, -17, 17.6 - Math.abs(i - 3.5) * 0.9)), p(tube([[-15, 21, -6], [-7, 27, 1], [0, 28.4, -3], [8, 26, -8]], 0.5, 14, 4), 0xa8987a)], 0, 0, 0, skull);
    add([p(tube([[-15, 0, 0], [-14.4, -11, 6], [-8, -14, 18], [0, -14.6, 21], [8, -14, 18], [14.4, -11, 6], [15, 0, 0]], 3.4, 30, 9), BONE), p(cushion(12, 7, 6, 2.6), BONE, 0, -14.6, 19), ...Array.from({ length: 8 }, (_, i) => p(cushion(2.2, 4, 2.2, 0.8), 0xf6efdc, (i - 3.5) * 2.5, -10.6, 20.4 - Math.abs(i - 3.5) * 0.9))], 0, 0, 0, jaw);

    // The tank on the lowest shelf: gravel, weed, a castle, three goldfish
    const tank = new THREE.Group(), r = stream(93); tank.position.set(-568, F + 101, -200); tank.rotation.y = Math.PI / 2; root.add(tank);
    add([p(cushion(208, 3, 62, 1), 0x33383e, 0, 1.5), p(cushion(208, 3, 62, 1), 0x33383e, 0, 67), p(cushion(200, 7, 56, 2), 0xd8b880, 0, 6), ...Array.from({ length: 40 }, (_, i) => p(ball(r(1.8, 3.6), 7), [0xe8d0a0, 0xb08a5c, 0xc8a878, 0x8fb0b4][i % 4], r(-94, 94), 9.6, r(-24, 25), { sy: 0.7 })), p(lathe([[0, 0], [11, 0], [11, 22], [13, 22], [13, 27], [0, 27]], 18), 0xb9a6a0, 60, 9, -8), p(new THREE.ConeGeometry(12, 15, 18), 0xc8563e, 60, 43, -8), p(ball(4, 10), INK, 60, 17, 2.6, { sy: 1.5, sz: 0.3 }), ...Array.from({ length: 16 }, (_, i) => { const x = [-78, -66, 24, 84][i % 4] + r(-5, 5), z = r(-20, 8), h = r(24, 48); return p(tube([[x, 8, z], [x + 4, 8 + h * 0.4, z], [x - 4, 8 + h * 0.75, z + 1], [x + 2, 8 + h, z]], 1.3, 10, 5), i % 3 ? 0x5f9a4c : 0x86b45a); })], 0, 0, 0, tank);
    const water = new THREE.Mesh(new THREE.BoxGeometry(202, 56, 57).translate(0, 33, 0), new THREE.MeshBasicMaterial({ color: 0x7fc4d4, transparent: true, opacity: 0.22, depthWrite: false })); water.renderOrder = 3; tank.add(water);
    const fish = [[0xf08a2c, 0xfff0d8, 1], [0xe8552c, 0xf0a03c, 0.8], [0xf4c044, 0xfff6dc, 0.7]].map(([c, d, s], i) => { const g = new THREE.Group(); g.scale.setScalar(s); tank.add(g); add([p(ball(8, 18), c, 0, 0, 0, { sx: 0.62, sz: 1.35 }), p(ball(6, 12), d, 0, -2.6, 1, { sx: 0.6, sz: 1.3 }), p(cushion(1, 7, 10, 0.4), c, 0, 7.6, -1, { rx: -0.3 }), ...both(q => [p(ball(1.9, 10), 0xffffff, q * 3.8, 1.6, 7), p(ball(1.1, 8), INK, q * 5, 1.6, 7.4), p(cushion(5, 0.8, 4, 0.3), d, q * 6, -2, 1, { rz: q * 0.5 })])], 0, 0, 0, g, wet); const tail = add(both(q => p(ball(6, 10), i % 2 ? d : c, 0, q * 3.6, -5, { sx: 0.14, sz: 1, sy: 0.6, rx: q * 0.6 })), 0, 0, -9, g, wet); return { g, tail, i }; });

    // A sparrow on the ledge outside
    const ledge = [682, PANE.y - 4, -160], bird = new THREE.Group(), head = new THREE.Group(), wings = [-1, 1].map(() => new THREE.Group()), B = 0x94683f, C = 0xd8c8ac; root.add(bird); bird.add(head, ...wings); head.position.set(0, 15, 6);
    add([p(cushion(38, 7, 330, 2), 0xbdb6a6, ledge[0] - 8, F + PANE.y - 8, WINDOWS[0]), p(cushion(38, 7, 330, 2), 0xbdb6a6, ledge[0] - 8, F + PANE.y - 8, WINDOWS[1])]);
    add([p(ball(8.4, 16), C, 0, 8.6, 0, { sz: 1.3, sy: 0.94 }), p(ball(7.8, 14), B, 0, 10.6, -2.6, { sz: 1.3 }), p(cushion(5, 1.4, 15, 0.5), 0x5f4630, 0, 9, -16, { rx: 0.2 }), ...both(s => p(tube([[s * 3, 4, 1], [s * 3.4, 0.4, 2], [s * 3.6, 0, 5]], 0.7, 6, 4), 0xb07a4a))], 0, 0, 0, bird);
    add([p(ball(5.8, 16), C), p(ball(5.7, 14), 0x7a5236, 0, 1.5, -0.8), p(ball(2.6, 10), 0x2a2420, 0, -3, 3.4, { sz: 0.6 }), p(new THREE.ConeGeometry(1.5, 5, 8), 0x4a4038, 0, 0, 7, { rx: Math.PI / 2 }), ...both(s => p(ball(1, 8), INK, s * 3.4, 1.4, 4.2))], 0, 0, 0, head);
    wings.forEach((g, i) => { const s = i ? 1 : -1; g.position.set(s * 6, 12, 0); add([p(ball(6, 12), B, s * 4, 0, -2, { sx: 1.3, sy: 0.24, sz: 1.5 }), p(ball(5, 10), 0x5f4630, s * 8, -0.3, -6, { sx: 1.1, sy: 0.18, sz: 1.5 })], 0, 0, 0, g); });

    root.traverse(o => { o.userData.noHit = true; }); scene.add(root);
    let t = 0, look = 0, nod = 0, away = -1, hop = 0; const eye = new THREE.Vector3();
    return { step(s, ringing) {
        t += s; wind.value = t; fall(t);
        eye.subVectors(plane.position, skull.position); const a = short(Math.atan2(eye.x, eye.z) - REST), ease = Math.min(1, s * 3); look += ((Math.abs(a) < 2 ? clamp(a, -1.25, 1.25) : 0.4 * Math.sin(t * 0.5)) - look) * ease; nod += (clamp(-Math.atan2(eye.y, Math.hypot(eye.x, eye.z)), -0.5, 0.3) - nod) * ease;
        skull.rotation.set(nod, REST + look, 0.05 * Math.sin(t * 0.7) + (ringing ? 0.1 * Math.sin(t * 40) : 0), 'YXZ'); jaw.rotation.x = ringing ? 0.22 + 0.22 * Math.sin(t * 34) : t % 9 < 0.5 ? 0.3 * Math.abs(Math.sin(t % 9 * 12)) : 0.02;
        for (const { g, tail, i } of fish) { const v = t * (0.42 - i * 0.06) + i * 2.1, x = Math.cos(v) * (74 - i * 8), z = Math.sin(v) * (11 - i * 2); g.rotation.y = Math.atan2(-Math.sin(v) * (74 - i * 8), Math.cos(v) * (11 - i * 2)); g.position.set(x, 34 + i * 6 + 6 * Math.sin(t * 0.7 + i * 2), z); tail.rotation.y = 0.5 * Math.sin(t * 7 + i); }
        // The sparrow hops along the ledge, and is off as soon as somebody comes to the window
        if (away < 0) { if (Math.hypot(plane.position.x - ledge[0], plane.position.y - F - ledge[1], plane.position.z - ledge[2]) < 230) away = 0; } else if ((away += s) > 11) away = -1;
        hop += s; const k = away < 0 ? 0 : away < 2 ? away / 2 : away > 9 ? (11 - away) / 2 : 1, jump = away < 0 && hop % 3.4 < 0.3 ? Math.sin(hop % 3.4 / 0.3 * Math.PI) * 5 : 0, side = 26 * Math.sin(Math.floor(hop / 3.4) * 2.4);
        bird.visible = k < 1; bird.position.set(ledge[0] - 4 + 520 * k, F + ledge[1] + jump + 260 * k ** 1.4, ledge[2] + side + 200 * k * k); bird.rotation.y = k ? (away < 2 ? Math.PI / 2 : -Math.PI / 2) : -Math.PI / 2 + 0.6 * Math.sin(Math.floor(hop / 1.7) * 1.9); head.rotation.y = 0.7 * Math.sin(Math.floor(hop * 1.3) * 2.2);
        wings.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * (k ? 0.9 * Math.sin(t * 46) : -1.25); });
    } };
}
