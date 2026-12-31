/**
 * A ram, 44 long and +z forward, its hooves on y = 0: the farm's own, and one pressed out of straw.
 *
 *   ramModel(look)   → { root, head, legs, step(dt, moved, pose) }
 *       look    { wool: [three shades], face, horn, scarf, straw: true for one tied together like a bale }: TRYK or KOSTEK
 *       moved   how far it has come since the last step: the legs keep pace with it
 *       pose    { head: how far the head is down, 0 up … 1.3 near the ground, tip: how far the body dips, air: 0 … 1 in a leap, paw: it scratches }
 *   NOSE             how far the brow is before the middle when the head is down: what meets the ball
 * Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { offSeed } from '../../core/offSeed.js';
import { ball, cushion, cyl, stream, tube } from '../../world/roomKit.js';

export const NOSE = 31;
export const TRYK = Object.freeze({ wool: [0xf3ead6, 0xe4d7ba, 0xd2c19c], face: 0x4a3a30, horn: 0xc79a55, scarf: 0xc8352a });
export const KOSTEK = Object.freeze({ wool: [0xe3bd62, 0xd0a549, 0xb98c38], face: 0xa87a30, horn: 0x8a5f26, scarf: 0x3f74b0, straw: true });
const TAU = Math.PI * 2, HIP = 15, NECK = Object.freeze([0, 29, 12]), HOOF = 0x2b231d;

/** A horn: a ridged coil from the brow back, down and forward again, thinner to its tip. */
function horn(side, color) {
    const n = 40, path = [], thick = i => 3.6 * (1 - 0.8 * (i / n) ** 1.3) * (1 + 0.09 * Math.sin(i * 1.9));
    for (let i = 0; i <= n; i++) { const k = i / n, a = 0.95 + k * TAU * 1.08, r = 9 - 4 * k; path.push([side * (2.6 + 10 * k ** 0.75), 6 + Math.sin(a) * r - 2 * k, 6 + Math.cos(a) * r]); }
    const g = tube(path, 1, n, 8), p = g.attributes.position, c = new THREE.CatmullRomCurve3(path.map(q => new THREE.Vector3(...q))), at = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, at); for (let j = 0; j <= 8; j++) { const o = i * 9 + j; v.fromBufferAttribute(p, o).sub(at).multiplyScalar(thick(i)).add(at); p.setXYZ(o, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return part(g, color);
}
/** Curls all over an egg of radii (a, b, c): what makes wool of it. */
function fleece(out, r, wool, n, [a, b, c], [x, y, z], size) {
    for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - h * h), f = i * 2.39996, s = size * r(0.8, 1.2); out.push(part(ball(s, 8), wool[Math.floor(r(0, 2.99))], { x: x + a * q * Math.cos(f), y: y + b * h, z: z + c * q * Math.sin(f) })); }
}
/** A body like a bale: stalks lying along it, two strings round it, ends that stick out. */
function bale(out, r, wool) {
    out.push(part(cushion(21, 20, 31, 5), wool[1], { y: 24 }));
    for (let i = 0; i < 230; i++) { const side = Math.floor(r(0, 4)), u = r(-1, 1), z = r(-12, 12), l = r(6, 15), t = { z, rz: 0 }; if (side < 2) Object.assign(t, { x: (side ? 1 : -1) * 10.5, y: 24 + u * 8 }); else Object.assign(t, { x: u * 9, y: side === 2 ? 34 : 14 }); out.push(part(new THREE.BoxGeometry(0.9, 0.9, l), wool[Math.floor(r(0, 2.99))], { ...t, ry: r(-0.13, 0.13), rx: r(-0.13, 0.13) })); }
    for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1; out.push(part(cyl(0.6, 0.6, r(2, 6), 5), wool[Math.floor(r(0, 2.99))], { x: r(-8.5, 8.5), y: 24 + r(-8, 8), z: s * 16, rx: Math.PI / 2 + r(-0.3, 0.3) })); }
    for (const z of [-7.5, 7.5]) out.push(part(cushion(22.6, 21.6, 1.3, 4), 0xf0e4c0, { y: 24, z }));
}

export function ramModel(look = TRYK) {
    return offSeed(() => {
        const { wool, face, straw } = look, r = stream(straw ? 7 : 3), mat = kitMaterial({ flatShading: false, roughness: 0.93, metalness: 0 }), mesh = list => { const m = new THREE.Mesh(bake(list), mat); m.castShadow = m.receiveShadow = true; return m; };
        const root = new THREE.Group(), body = new THREE.Group(), trunk = [], skull = [];
        if (straw) { bale(trunk, r, wool); for (let i = 0; i < 9; i++) trunk.push(part(cyl(0.4, 0.8, 9, 5), wool[i % 3], { x: r(-2, 2), y: 30 + r(-1, 1), z: -19, rx: -1 + r(-0.3, 0.3), rz: r(-0.3, 0.3) })); }
        else { trunk.push(part(ball(1, 16), wool[1], { y: 25, sx: 10.5, sy: 10, sz: 16 })); fleece(trunk, r, wool, 74, [9.6, 9, 15], [0, 25.4, 0], 4.1); fleece(trunk, r, wool, 9, [2.4, 2.4, 2.4], [0, 28, -18], 2.1); }
        const cloth = look.scarf; trunk.push(part(new THREE.TorusGeometry(8, 2.5, 8, 22), cloth, { y: 28, z: 13.5, rx: -0.5, sy: 1.08 }), part(cushion(4.6, 11, 1.8, 0.8), cloth, { x: 6.5, y: 20.5, z: 17, rz: 0.2, rx: -0.12 }));
        trunk.push(part(cyl(1.6, 3, 4, 12), 0xe8b53c, { y: 18, z: 18.2 }), part(ball(1.1, 8), 0x6a4a1c, { y: 15.8, z: 18.2 })); // the bell

        if (straw) { skull.push(part(cushion(11, 12, 13, 3), wool[0], { y: 7, z: 10 }), part(cushion(8, 7.5, 9, 2.4), face, { y: 2.4, z: 17.5, rx: 0.3 })); for (const y of [2, 11]) skull.push(part(cushion(11.8, 0.9, 13.8, 0.4), 0xf0e4c0, { y, z: 10 })); }
        else { skull.push(part(ball(1, 14), face, { y: 6.6, z: 11, sx: 5.6, sy: 6.2, sz: 7 }), part(ball(1, 14), face, { y: 1.8, z: 17, sx: 3.9, sy: 3.9, sz: 6.6, rx: 0.42 }), part(ball(1, 10), 0x2a201a, { y: -0.6, z: 22, sx: 2.6, sy: 1.8, sz: 1.6 })); fleece(skull, r, wool, 18, [4.4, 3, 4.6], [0, 12, 8.4], 2.9); fleece(skull, r, wool, 16, [5.4, 5.6, 5], [0, 3, 2], 3.4); }
        for (const s of [-1, 1]) {
            skull.push(horn(s, look.horn), part(ball(1, 10), face, { x: s * 9, y: 4.6, z: 8, sx: 4.6, sy: 1.7, sz: 2.2, rz: -s * 0.45 }));
            skull.push(part(ball(1.75, 12), 0xfdf8ea, { x: s * 4.3, y: 7.6, z: 15.2 }), part(ball(1.05, 10), 0x14100c, { x: s * 4.6, y: 7.5, z: 16.4 }), part(cushion(4.4, 1.3, 1.8, 0.5), straw ? look.horn : wool[2], { x: s * 4.2, y: 10, z: 15.6, rz: s * 0.38 })); // a brow that means it
        }
        const head = mesh(skull), legs = [[-6, 9.5], [6, 9.5], [-6, -10], [6, -10]].map(([x, z], i) => { const g = mesh([part(cyl(2.9, 1.9, HIP - 3, 10), straw ? wool[1] : face, { y: -(HIP - 3) / 2 }), part(cyl(2.1, 2.7, 3.4, 10), HOOF, { y: 1.7 - HIP }), ...(straw ? [part(cyl(2.7, 2.7, 1, 10), 0xf0e4c0, { y: -7 })] : [part(ball(3.9, 10), wool[i % 3], { y: 0 })])]); g.position.set(x, HIP, z); return g; });
        head.position.set(...NECK); body.add(mesh(trunk), head); root.add(body, ...legs); root.traverse(o => { o.userData.noHit = true; });
        let beat = 0, gait = 0, down = 0, t = r(0, 200);
        return { root, body, head, legs, get beat() { return beat; },
            step(dt, moved, { head: want = 0, tip = 0, air = 0, paw = false } = {}) {
                const k = q => 1 - (1 - q) ** dt, v = Math.abs(moved) / Math.max(dt, 0.01); t += dt; beat += moved * 0.115; gait += (Math.min(1, v / 3) * (1 - air) - gait) * k(0.3); down += (want - down) * k(0.24);
                const run = Math.min(1, v / 8), hop = gait * (1 + 2.4 * run) * Math.abs(Math.sin(beat)), scratch = paw ? Math.max(0, Math.sin(t * 0.16)) * Math.max(0, Math.sin(t * 0.021)) : 0;
                body.position.y = hop; body.rotation.x = tip + 0.09 * run * Math.sin(beat * 2); head.rotation.x = down - tip * 0.5 + 0.035 * Math.sin(t * 0.045) + 0.12 * gait * Math.sin(beat * 2 + 1);
                legs.forEach((leg, i) => { const back = i > 1, walk = Math.sin(beat + (i === 0 || i === 3 ? 0 : Math.PI)), gallop = Math.sin(beat + (back ? 2.2 : 0) + (i % 2) * 0.4); leg.rotation.x = gait * (0.5 * walk * (1 - run) + 0.95 * gallop * run) + air * (back ? 0.9 : -0.9) - (i === 1 ? 0.75 * scratch * Math.sin(t * 0.5) : 0); leg.position.y = HIP + hop * 0.7 - (back ? -1 : 1) * Math.sin(tip) * 10; });
            } };
    });
}
