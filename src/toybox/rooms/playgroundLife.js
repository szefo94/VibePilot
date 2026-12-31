/**
 * What moves on the village playground by itself: the wind, leaves coming down, washing on its line, smoke, swallows, sparrows who mind the
 * plane, the seesaw that creaks, horses going up and down, a cat. None of it can be hit.
 *
 *   buildLife(group, map) → { step(dt, s, t) }: s seconds later; `t` is the mission's clock, which the movers follow (toybox/scenery.js)
 *
 * Every y is measured from the grass. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { fxRandom } from '../../core/offSeed.js';
import { METAL, P, PLAIN, PLASTIC, WOOD, at, ball, look, lookMaterial, pipe, slabX, smooth, tubeY } from '../../core/skins.js';
import { PUFF, emit } from '../../effects/particles.js';
import { mix, noise } from '../../entities/looks/creature.js';
import { plane } from '../../player/plane.js';
import { canvasTexture, stream } from '../../world/roomKit.js';
import { CHIMNEYS, sway, wind } from './playgroundYard.js';

const F = groundLevel, TAU = Math.PI * 2, SIDES = [-1, 1], SMOKE = [0.86, 0.8, 0.76];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const wear = parts => { const m = new THREE.Mesh(look(parts, { tile: 40 }), lookMaterial()); m.castShadow = m.receiveShadow = true; return m; };

function leaves(group) {
    const r = stream(71), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-4, 0, 0, 0, 0.8, -3, 5, 0, 0, -4, 0, 0, 5, 0, 0, 0, 0.8, 3], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
    const N = 420, FALL = 46, m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), N), c = new THREE.Color(), air = [];
    for (let i = 0; i < N; i++) {
        m.setColorAt(i, c.set([0xe0a030, 0xd07a28, 0xb85a26, 0xc8b040, 0x9aa040][i % 5]));
        if (i < FALL) { air.push({ x: r(-1000, 1000), y: r(0, 420), z: r(-900, 900), v: r(16, 28), k: r(0, 9) }); continue; }
        const e = i % 3 ? r(620, 1060) : r(0, 700), a = r(0, TAU); m.setMatrixAt(i, M.compose(V.set(Math.max(-1060, Math.min(1060, Math.cos(a) * e * 1.2)), F + 1, Math.max(-960, Math.min(960, Math.sin(a) * e * 1.1))), Q.setFromEuler(E.set(r(-0.3, 0.3), a * 7, r(-0.3, 0.3))), S.setScalar(r(0.7, 1.2))));
    }
    m.receiveShadow = true; m.frustumCulled = false; group.add(m);
    return s => {
        air.forEach((o, i) => { o.y -= o.v * s; o.k += s; o.x += (20 + 26 * Math.sin(o.k * 1.6)) * s; o.z += 18 * Math.cos(o.k * 1.2) * s; if (o.y < 1) { o.y = 330 + fxRandom() * 120; o.x = (fxRandom() * 2 - 1.1) * 1000; o.z = (fxRandom() * 2 - 1) * 900; } m.setMatrixAt(i, M.compose(V.set(o.x, F + o.y, o.z), Q.setFromEuler(E.set(Math.sin(o.k * 2.2), o.k * 1.4, Math.cos(o.k * 1.6) * 1.2)), S.setScalar(1.15))); });
        m.instanceMatrix.needsUpdate = true;
    };
}

/** Sheets and shirts between three poles west of the fence, the sun behind them. */
function washing(group) {
    const X = -1240, poles = [-560, -230, 100], Y = 178, parts = poles.map(z => P(tubeY(4, 5, 196, 10).translate(X, 98, z), 0x8a6844, WOOD)); for (let i = 1; i < 3; i++) parts.push(P(pipe([[X, 190, poles[i - 1]], [X, Y, (poles[i - 1] + poles[i]) / 2], [X, 190, poles[i]]], 0.9, 5, 16), 0xe8e4d8, PLASTIC));
    const line = wear(parts); line.position.y = F; group.add(line);
    const pos = [], col = [], uv = [], index = [], c = new THREE.Color(), SHIRT = [[0.3, 0], [0.7, 0], [0.86, 0.06], [1, 0.3], [0.86, 0.38], [0.78, 0.24], [0.78, 1], [0.22, 1], [0.22, 0.24], [0.14, 0.38], [0, 0.3], [0.14, 0.06]];
    const inside = (u, v) => { let on = false; for (let i = 0, j = SHIRT.length - 1; i < SHIRT.length; j = i++) { const [a, b] = SHIRT[i], [d, e] = SHIRT[j]; if (b > v !== e > v && u < (d - a) * (v - b) / (e - b) + a) on = !on; } return on; };
    const hang = (z, w, h, color, shirt = false, stripe = null) => { const nu = shirt ? 28 : 10, nv = shirt ? 24 : 12, o = pos.length / 3, sag = q => { const k = q < poles[1] ? 0 : 1, t = (q - poles[k]) / (poles[k + 1] - poles[k]) * 2 - 1; return Y + 12 * t * t; }; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = z + (i / nu - 0.5) * w; pos.push(X, F + sag(q) - j / nv * h, q); uv.push(j / nv * h / 90, 0); c.set(stripe && Math.floor(j / nv * 9) % 2 ? stripe : color); col.push(c.r, c.g, c.b); if (i < nu && j < nv && (!shirt || inside((i + 0.5) / nu, (j + 0.5) / nv))) { const a = o + j * (nu + 1) + i; index.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } } };
    hang(-480, 110, 104, 0xf6f2ea); hang(-370, 62, 70, 0xd8534a, true); hang(-296, 58, 66, 0xf0ead8, true, 0x3f6fb0); hang(-160, 100, 96, 0xbcd6e6); hang(-60, 60, 68, 0xf0c04a, true); hang(26, 90, 92, 0xf6f2ea, false, 0xe8a0b0);
    const g = new THREE.BufferGeometry(); for (const [name, a, n] of [['position', pos, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n)); g.setIndex(index); g.computeVertexNormals();
    group.add(new THREE.Mesh(g, sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, emissive: 0x3a2c1c }), 'float low = uv.x; transformed.x += low * (16.0 + 15.0 * sin(uWind * 1.9 + position.z * 0.02) + 6.0 * sin(uWind * 4.6 + position.z * 0.07 + position.y * 0.05)); transformed.y += low * low * 6.0; transformed.z += low * 5.0 * sin(uWind * 2.3 + position.z * 0.03);', 'washing')));
    // The rug on the beater's frame inside the fence
    const weave = canvasTexture(128, 256, (x, w, h) => { x.fillStyle = '#8c2f2a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e8c890'; x.lineWidth = 5; x.strokeRect(10, 10, w - 20, h - 20); for (let j = 0; j < 5; j++) { x.fillStyle = ['#2f4f6a', '#d8a848'][j % 2]; x.save(); x.translate(w / 2, 32 + j * 48); x.rotate(Math.PI / 4); x.fillRect(-17, -17, 34, 34); x.fillStyle = '#f0e0b8'; x.fillRect(-7, -7, 14, 14); x.restore(); } for (let i = 0; i < w; i += 4) { x.fillStyle = '#f0e6cc'; x.fillRect(i, 0, 2, 7); x.fillRect(i, h - 7, 2, 7); } }); weave.colorSpace = THREE.NoColorSpace;
    const rug = new THREE.PlaneGeometry(92, 1, 8, 28), p = rug.attributes.position, fall = 124; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, d = (v - 0.45) * fall * 1.6; p.setXYZ(i, 965 + Math.sign(d) * Math.min(5.6, Math.abs(d)), F + 154 - Math.max(0, Math.abs(d) - 5), 370 + p.getX(i)); } rug.computeVertexNormals();
    const cloth = new THREE.Mesh(rug, sway(new THREE.MeshStandardMaterial({ map: weave, roughness: 1, side: THREE.DoubleSide }), `float low = max(0.0, ${(F + 146).toFixed(1)} - position.y) / 100.0; transformed.x += sign(position.x - 965.0) * low * (3.0 + 4.0 * sin(uWind * 1.6 + position.z * 0.05));`, 'rug')); cloth.castShadow = true; group.add(cloth);
}

/** A bird of eight triangles, wings out to ±x at height 0 … 1 (scaled to beat), nose to +z. */
function birdShape() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 5, -1.7, 0, 0, 1.7, 0, 0, 0, 0, -6, 1.7, 0, 0, -1.7, 0, 0, 0, 0, 5, 0, -2, 0, -1.7, 0, 0, 0, 0, 5, 1.7, 0, 0, 0, -2, 0, 0, 0, 2.6, -8, 1, -1, 0, 0, -1.6, 0, 0, 2.6, 0, 0, -1.6, 8, 1, -1, 0, 0, -3, -2.4, 0, -9, 0, 0, -5, 0, 0, -3, 0, 0, -5, 2.4, 0, -9], 3)); g.computeVertexNormals(); return g; }
function birds(group, spots) {
    const r = stream(83), shape = birdShape(), HIGH = 9, m = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), HIGH + spots.length), c = new THREE.Color(); m.frustumCulled = false; group.add(m);
    const high = Array.from({ length: HIGH }, (_, i) => ({ a: r(0, TAU), q: r(260, 760), y: r(480, 640), v: r(0.22, 0.4) * (i % 2 ? 1 : -1), k: r(0, 9) })), low = spots.map(([x, y, z], i) => ({ x, y, z, home: [x, y, z], k: r(0, 9), away: 0, a: r(0, TAU), i }));
    for (let i = 0; i < HIGH + spots.length; i++) m.setColorAt(i, c.set(i < HIGH ? 0x2a3040 : [0x8a6a48, 0x9a7850, 0x74583c][i % 3]));
    let t = 0;
    return s => {
        t += s;
        high.forEach((o, i) => { o.a += o.v * s; const q = o.q + 90 * Math.sin(t * 0.3 + o.k), x = Math.cos(o.a) * q, z = Math.sin(o.a) * q, beat = Math.sin(t * 3 + o.k * 3) > 0.2 ? Math.sin(t * 26 + o.k) * 5 : 1.5; m.setMatrixAt(i, M.compose(V.set(x, F + o.y + 40 * Math.sin(t * 0.7 + o.k), z), Q.setFromEuler(E.set(0, Math.atan2(-Math.sin(o.a) * o.v, Math.cos(o.a) * o.v), o.v > 0 ? 0.5 : -0.5)), S.set(1.7, beat, 1.7))); });
        const p = plane.position;
        low.forEach((o, i) => {
            const near = Math.hypot(p.x - o.x, p.z - o.z) < 190 && p.y < F + o.y + 170;
            if (!o.away && near) { o.away = 0.01; o.a = Math.atan2(o.x - p.x, o.z - p.z) + (o.i % 5 - 2) * 0.3; }
            if (o.away) { // up and off in a flurry, and back when it is quiet again
                o.away += s; const out = Math.min(o.away, 2.6), back = Math.max(0, Math.min(1, (o.away - 14) / 2.5)); if (back >= 1) { if (near) o.away = 3; else { o.away = 0; [o.x, o.y, o.z] = o.home; } }
                const d = 150 * out * (1 - back); if (o.away > 2.6 && o.away < 14) { m.setMatrixAt(HIGH + i, NONE); return; }
                m.setMatrixAt(HIGH + i, M.compose(V.set(o.home[0] + Math.sin(o.a) * d, F + o.home[1] + d * 0.8, o.home[2] + Math.cos(o.a) * d), Q.setFromEuler(E.set(-0.5 + back, o.a + (back ? Math.PI : 0), 0)), S.set(1, Math.sin(o.away * 40 + o.i) * 5, 1))); return;
            }
            o.k += s; const hop = Math.max(0, Math.sin(o.k * 1.1 + o.i) - 0.8) * 5, peck = Math.sin(o.k * 7) > 0 && Math.sin(o.k * 0.9 + o.i) > 0 ? 0.6 : 0; m.setMatrixAt(HIGH + i, M.compose(V.set(o.x, F + o.y + 2.6 + hop * 3, o.z), Q.setFromEuler(E.set(peck, o.a + Math.sin(o.k * 0.4) * 1.5, 0)), S.set(0.5, 0.4, 1)));
        });
        m.instanceMatrix.needsUpdate = true;
    };
}

/** Asleep on the warm end of the bench, but for the tail. */
function cat(group) {
    const fur = smooth(p => mix(0xe08a3c, 0xf6e6cc, Math.sin(p[2] * 0.9 + noise(p, 5) * 2) > 0.5 ? 0.35 : p[1] < 3 ? 0.7 : 0)), body = wear([
        P(ball(9, 1, 0.76, 1.1, 18, 12).translate(0, 6.6, -6), fur, PLAIN), P(ball(7.6, 1, 0.8, 1.35, 18, 12).translate(0, 6.2, 4), fur, PLAIN), P(at(ball(6, 1, 0.9, 1), 3, 8, 17), fur, PLAIN), P(at(ball(2.6, 1.1, 0.7, 0.9), 3, 6.4, 22), 0xf8ecd8, PLAIN), P(at(ball(0.8), 3, 7.4, 24.2), 0xd8707a, PLASTIC),
        ...SIDES.flatMap(s => [P(new THREE.ConeGeometry(2.2, 4.6, 4).rotateZ(-s * 0.3).translate(3 + s * 3.6, 14, 16), fur, PLAIN), P(pipe([[3 + s * 1.4, 8.8, 22.4], [3 + s * 2.6, 8.2, 22.4], [3 + s * 3.8, 8.9, 21.6]], 0.35, 4, 6), 0x3a2418, PLAIN), P(pipe([[s * 5, 3, 10], [s * 5, 2, 17], [s * 4, 2, 23]], 2.2, 8, 8), fur, PLAIN)])]), tail = wear([P(pipe([[0, 0, 0], [-9, -1, -3], [-16, -4, -2], [-18, -14, 0], [-17, -23, 3], [-14, -28, 4]], t => 2.4 - 0.8 * t, 8, 20), fur, PLAIN)]);
    tail.position.set(-4, 4, -12); body.add(tail); body.position.set(649, F + 54, -80); body.rotation.y = 0.12; body.scale.setScalar(1.15); group.add(body);
    return t => { tail.rotation.set(0.16 * Math.sin(t * 1.3) + 0.08 * Math.sin(t * 3.1), 0, 0); body.scale.y = 1.15 * (1 + 0.025 * Math.sin(t * 1.9)); };
}
/** The cock on the ridge of the slide's tower. */
function vane(group, { x }) {
    const top = wear([P(slabX([[-24, 0], [-28, 14], [-18, 26], [-14, 12], [-4, 8], [6, 12], [8, 24], [12, 28], [16, 25], [21, 22], [16, 20], [15, 8], [6, -2], [-10, -4]], 2, 0.5).translate(0, 26, 0), 0x3a4a44, METAL), P(slabX([[8, 27], [10, 33], [12, 29], [14, 32], [15, 26]], 2.4).translate(0, 26, 0), 0xc8382c, PLASTIC), P(tubeY(1.2, 1.2, 26, 8).translate(0, 13, 0), 0x3a4a44, METAL), P(tubeY(0.9, 0.9, 40, 6).rotateX(Math.PI / 2).translate(0, 14, 0), 0x3a4a44, METAL), P(at(ball(3), 0, 2, 0), 0xdfa93c, METAL)]);
    top.position.set(x, F + 404, 88); group.add(top); return t => { top.rotation.y = 1.1 + 0.35 * Math.sin(t * 0.6) + 0.12 * Math.sin(t * 2.3); };
}

export function buildLife(group, map) {
    const round = map.movers.find(m => m.kind === 'round'), CRUMBS = [[596, 0, -40], [612, 0, -78], [584, 0, -92], [606, 0, -16], [570, 0, -58], [-250, 0, -640], [-268, 0, -622], [-232, 0, -612], [180, 0, 560], [160, 0, 578], [196, 0, 584]];
    const fall = leaves(group), fly = birds(group, CRUMBS), sleep = cat(group), turn = vane(group, map.slide); washing(group);
    let next = 0;
    const step = (dt, s, t) => {
        wind.value += s; fall(s); fly(s); sleep(wind.value); turn(wind.value);
        round.horses.forEach((h, i) => { const a = t * 1.9 + i * TAU / round.horses.length; h.position.y = round.y + 7 * Math.sin(a); h.rotation.x = 0.1 * Math.cos(a); });
        map.seesaw.rotation.z = 0.045 * Math.sin(wind.value * 0.8) + 0.012 * Math.sin(wind.value * 2.3);
        if ((next -= s) <= 0) { next = 0.7; for (const [x, y, z] of CHIMNEYS.slice(0, 4)) emit(PUFF, x, F + y, z, { vx: 26, vy: 46, vz: 10, life: 7, s0: 16, s1: 90, color: SMOKE, a: 0.22, drag: 0.1 }); }
    };
    step(0, 0, 0);
    return { step };
}
