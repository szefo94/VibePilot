/**
 * Kasztan, the horse before the wagon at the harvest in Roztocze: a Polish heavy horse, a chestnut with a pale mane, in one skin over bones, so that
 * neck and legs bend instead of coming apart. Origin on the ground under his middle, +z ahead, 62 to the withers.
 *
 *   horse()  → { root, bones, calm, gait(), step(dt, { x, z, yaw, scale, heed, call }) }
 *     step   dt in frames. He finds out by himself how he was moved since the last time, and sets his hooves so that they stay where they stand:
 *            a walk while it is slow, a trot when it is fast, steps to the side when he is turned. Standing he breathes, rests a hind leg, chases
 *            flies with ears and tail, looks at whoever drives past (heed: { x, z }) and grazes after a while. call: he neighs.
 *            Returns how many hooves came down in it.
 */
import { cushion, noise, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, COAT = 0x9c4f22, BELLY = 0xbd7a45, DEEP = 0x74371a, FLAX = 0xe6c388, SOCK = 0xf4ead8, HOOF = 0x4b4038, NOSE = 0xb98a78, LEATHER = 0x3d2417, BRASS = 0xe0b04a, SHAFT = 0xb08a56, RED = 0xd8413a;
/** Bones: parent, and where the joint is in the horse as he is made. */
const BONES = {
    body: [null, 0, 46, 0], belly: ['body', 0, 42, -3], neck: ['body', 0, 50, 22], crest: ['neck', 0, 61, 31], head: ['crest', 0, 77, 43], jaw: ['head', 0, 73, 46], earL: ['head', -3.3, 81, 43], earR: ['head', 3.3, 81, 43], maneA: ['neck', 4, 62, 24], maneB: ['crest', 4, 74, 35],
    tailA: ['body', 0, 55, -32], tailB: ['tailA', 0, 47, -37], tailC: ['tailB', 0, 35, -38.5], tailD: ['tailC', 0, 23, -38],
};
const LEGS = [{ id: 'fl', x: -7.6 }, { id: 'fr', x: 7.6 }, { id: 'hl', x: -7.6, hind: true }, { id: 'hr', x: 7.6, hind: true }];
for (const { id, x, hind } of LEGS) Object.assign(BONES, hind ? { [`${id}A`]: ['body', x, 50, -18], [`${id}B`]: [`${id}A`, x, 22, -28.5], [`${id}C`]: [`${id}B`, x, 8.4, -25] } : { [`${id}A`]: ['body', x, 52, 19], [`${id}B`]: [`${id}A`, x, 20, 17.4], [`${id}C`]: [`${id}B`, x, 8.4, 17] });
const NAMES = Object.keys(BONES), INDEX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// --- His skin: tubes with an oval section, drawn along rings ------------------------------------------------------------------------------
/** A ring: middle, half its width, how far it goes to the front (or top) and to the back (or bottom), and the bones that hold it. */
const ring = (x, y, z, w, f, b, on) => ({ c: [x, y, z], w, f, b, on });
const halves = (a, b) => Object.fromEntries([...Object.entries(a), ...Object.entries(b)].map(([n, w]) => [n, w / 2]));
function skin() {
    const P = [], N = [], C = [], SI = [], SW = [], I = [], c = new THREE.Color(), d = new THREE.Color(), v = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3();
    const cat = (a, b, e, g, k) => 0.5 * (2 * b + (e - a) * k + (2 * a - 5 * b + 4 * e - g) * k * k + (3 * b - a - 3 * e + g) * k * k * k);
    const paint = (list, x, y, z) => { c.set(list[0]); for (let i = 1; i < list.length; i += 2) c.lerp(d.set(list[i]), clamp(list[i + 1], 0, 1)); return c.multiplyScalar(0.94 + 0.12 * noise(x * 0.35 + 9, (y + z * 0.7) * 0.35 + 20)); };
    /** `tint(x, y, z, n)` → [colour, colour, share …]; `side`: which way the width goes. */
    const loft = (rings, tint, { sides = 16, cuts = 4, side = [1, 0, 0] } = {}) => {
        const s = new THREE.Vector3(...side).normalize(), rows = [], at = i => rings[clamp(i, 0, rings.length - 1)], first = P.length / 3, geo = [], tri = [];
        for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < cuts + (i === rings.length - 2 ? 1 : 0); j++) {
            const k = j / cuts, [a, b, e, g] = [at(i - 1), at(i), at(i + 1), at(i + 2)], one = q => Math.max(0.05, cat(q(a), q(b), q(e), q(g), k)), on = {};
            for (const [n, w] of Object.entries(b.on)) on[n] = (on[n] ?? 0) + w * (1 - k); for (const [n, w] of Object.entries(e.on)) on[n] = (on[n] ?? 0) + w * k;
            rows.push({ c: [0, 1, 2].map(m => cat(a.c[m], b.c[m], e.c[m], g.c[m], k)), w: one(q => q.w), f: one(q => q.f), b: one(q => q.b), on: Object.entries(on).filter(q => q[1] > 0.001).sort((m, n) => n[1] - m[1]).slice(0, 4) });
        }
        const vert = (x, y, z, n, on) => { geo.push(x, y, z); const q = paint(tint(x, y, z, n), x, y, z), all = on.reduce((m, e) => m + e[1], 0); P.push(x, y, z); C.push(q.r, q.g, q.b); for (let m = 0; m < 4; m++) { SI.push(on[m] ? INDEX[on[m][0]] : 0); SW.push(on[m] ? on[m][1] / all : 0); } };
        rows.forEach((r, i) => {
            const a = rows[Math.max(0, i - 1)].c, b = rows[Math.min(rows.length - 1, i + 1)].c; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); up.crossVectors(t, s).normalize();
            for (let k = 0; k < sides; k++) { const g = k / sides * TAU, u = Math.cos(g), o = Math.sin(g); v.set(...r.c).addScaledVector(s, o * r.w).addScaledVector(up, u * (u > 0 ? r.f : r.b)); vert(v.x, v.y, v.z, u, r.on); }
        });
        vert(...rows[0].c, 0, rows[0].on); vert(...rows.at(-1).c, 0, rows.at(-1).on); const top = rows.length * sides, last = (rows.length - 1) * sides;
        for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides; tri.push(a, a + sides, b, b, a + sides, b + sides); }
        for (let k = 0; k < sides; k++) { const n = (k + 1) % sides; tri.push(top, k, n, top + 1, last + n, last + k); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(geo, 3)); g.setIndex(tri); g.computeVertexNormals(); N.push(...g.attributes.normal.array); for (const i of tri) I.push(first + i); g.dispose();
    };
    const coat = (x, y, z, n) => [COAT, BELLY, soft(41, 30, y) * 0.75, DEEP, n > 0 ? n * 0.35 : 0];
    // The barrel, from the rump to the breast
    const B = { body: 1 }, G = { body: 0.4, belly: 0.6 };
    loft([ring(0, 48, -33.5, 3, 3, 5, B), ring(0, 47, -31.5, 9, 9.5, 10, B), ring(0, 46.5, -26, 13.4, 13.6, 13, B), ring(0, 46.5, -18, 14.8, 15, 13.2, B), ring(0, 45, -8, 14.2, 13.6, 14, G), ring(0, 44, 2, 15, 13.6, 14.8, G), ring(0, 44.5, 12, 14.4, 16.4, 14.6, { body: 0.8, belly: 0.2 }), ring(0, 45, 20, 13.2, 15.4, 13, B), ring(0, 45, 27, 11.4, 10.5, 11.5, { body: 0.9, neck: 0.1 }), ring(0, 45, 31.4, 7.4, 6, 8, { body: 0.9, neck: 0.1 }), ring(0, 45, 32.8, 3, 2.4, 3, B)], coat, { sides: 24 });
    loft([ring(0, 45, 19, 9.6, 12, 11, B), ring(0, 52, 25, 9.2, 11.6, 12.4, { body: 0.6, neck: 0.4 }), ring(0, 61, 31, 7.4, 9.8, 10.4, { neck: 0.75, crest: 0.25 }), ring(0, 70, 37, 6, 8, 8.2, { crest: 0.9, neck: 0.1 }), ring(0, 77, 42, 5.2, 6, 6.8, { crest: 0.55, head: 0.45 }), ring(0, 80.4, 46, 4, 3.6, 5, { head: 1 })], coat, { sides: 20 });
    const H = { head: 1 }, J = { jaw: 1 };
    const face = (x, y, z, n) => [COAT, SOCK, n > 0.45 ? soft(3.1, 1.7, Math.abs(x)) : 0, NOSE, soft(61.5, 58.5, y) * 0.85, DEEP, n < -0.3 ? 0.2 : 0];
    loft([ring(0, 81.4, 41, 3, 2.4, 4, H), ring(0, 80, 45, 5.4, 3.9, 7.6, H), ring(0, 76, 49.4, 6.1, 4.4, 8.4, H), ring(0, 71, 53.8, 5.1, 4.1, 5.8, H), ring(0, 66, 57.8, 4, 3.5, 3.6, H), ring(0, 62, 61.2, 3.9, 3.5, 3, H), ring(0, 59.2, 63.8, 4.2, 3.6, 3, H), ring(0, 57.2, 65.4, 3, 2.4, 2, H)], face, { sides: 20 });
    loft([ring(0, 72, 46.5, 3.4, 2, 4.4, J), ring(0, 66.8, 52.4, 3.1, 2, 3.2, J), ring(0, 61.8, 57.6, 2.8, 1.8, 2, J), ring(0, 58.7, 61, 3.2, 2, 2.1, J), ring(0, 57.2, 62.8, 1.9, 1.2, 1.4, J)], (x, y) => [DEEP, NOSE, soft(62, 57, y) * 0.8]);
    for (const [s, e] of [[-1, 'earL'], [1, 'earR']]) { const E = { [e]: 1 }, X = 3.3 * s; loft([ring(X, 80, 43, 1.6, 1.2, 1.4, E), ring(X * 1.08, 83.5, 43, 2.2, 0.5, 1.6, E), ring(X * 1.12, 87.4, 43.6, 1.6, 0.4, 1.1, E), ring(X * 1.06, 90.6, 44.8, 0.3, 0.2, 0.3, E)], (x, y, z, n) => [COAT, DEEP, n < -0.2 ? 0.75 : 0], { sides: 10, cuts: 3 }); }
    // Legs: joints are where a ring belongs to two bones
    for (const { id, x, hind } of LEGS) {
        const [a, b, e] = ['A', 'B', 'C'].map(k => id + k), U = { [a]: 1 }, L = { [b]: 1 }, K = { [a]: 0.5, [b]: 0.5 }, T = { [b]: 0.5, [e]: 0.5 }, S = { [e]: 1 }, m = k => ({ body: 1 - k, [a]: k }), i = x * 0.94;
        const tint = (_x, y, z, n) => (y < 5 ? [HOOF, BELLY, noise(y * 2, 3) * 0.3] : [COAT, DEEP, soft(34, 22, y) * 0.55, SOCK, soft(hind ? 19 : 15, hind ? 15 : 12, y + (n > 0 ? -1 : 1))]);
        const foot = z => [ring(i, 8.4, z, 3.7, 3.5, 4.1, T), ring(i, 6, z + 1, 3.8, 3.7, 3.7, S), ring(i, 5.1, z + 1.4, 4.4, 4.3, 4, S), ring(i, 4.7, z + 1.5, 4.5, 4.5, 4, S), ring(i, 0.2, z + 2.6, 5.4, 5.8, 4.8, S), ring(i, 0, z + 2.6, 4, 4.4, 3.6, S)];
        loft(hind ? [ring(x * 0.8, 56, -19, 4, 6, 7, m(0.1)), ring(x * 0.94, 49, -20, 7.6, 11, 11, m(0.45)), ring(x, 42, -20, 8, 12, 11, m(0.85)), ring(x, 35.5, -20.5, 6.8, 9.6, 8.6, U), ring(x, 29.5, -23.4, 5, 6, 6, U), ring(x, 25.4, -26, 3.8, 4.2, 4.4, U), ring(x, 21.6, -27.4, 3.7, 3.8, 4.8, K), ring(x, 17.4, -26.8, 3.1, 3.1, 3.5, L), ring(i, 12.4, -25.8, 2.8, 2.8, 3.1, L), ...foot(-25)]
            : [ring(x * 0.7, 56, 17, 4, 6, 6, m(0.1)), ring(x * 0.92, 49, 19, 6.6, 9, 9, m(0.4)), ring(x, 42.5, 20, 7, 8.6, 9.4, m(0.8)), ring(x, 36, 18.4, 5.7, 6.4, 7.6, U), ring(x, 29.6, 17.8, 4.4, 4.9, 5, U), ring(x, 24, 17.4, 3.6, 3.9, 3.9, U), ring(x, 20, 17.5, 3.9, 4.1, 3.7, K), ring(x, 16, 17.1, 3, 3, 3.2, L), ring(i, 12, 17, 2.7, 2.7, 3, L), ...foot(17)], tint, { sides: 14, cuts: 3 });
        // The feathers over his hooves
        const z = hind ? -25 : 17; for (let k = 0; k < 15; k++) { const g = (k / 15 + 0.5) * TAU, o = Math.sin(g), u = Math.cos(g), back = u < 0 ? -u * 1.9 : 0, j = noise(k * 2.7 + x, 13) * 1.6; loft([ring(i + o * 2.2, 12 + back, z + u * 2.2, 0.9, 0.5, 0.5, L), ring(i + o * 3.6, 8.8, z + u * 3.7 - back * 0.4, 1.25, 0.7, 0.7, T), ring(i + o * 4.6, 5.6, z + 1 + u * 4.8 - back * 0.7, 1, 0.5, 0.5, S), ring(i + o * 5, 3 + j, z + 1.3 + u * 5.2 - back * 0.7, 0.2, 0.15, 0.15, S)], () => [SOCK, FLAX, k % 3 * 0.18], { sides: 6, cuts: 2, side: [u, 0, -o] }); }
    }
    // Mane: locks from the crest over to his right side, a forelock between the ears; the tail
    const hair = i => [FLAX, 0xc79a58, i % 3 * 0.3, 0xfff0cc, i % 4 === 1 ? 0.45 : 0];
    for (let i = 0; i < 26; i++) {
        const k = i / 25, y = mix(83, 61, k), z = mix(41.5, 15.5, k) + Math.sin(k * Math.PI) * 1.6, w = mix(5.6, 9.6, k), j = noise(i * 3.1 + 5, 7), drop = 9 + 6 * Math.sin(k * Math.PI) + 5 * j, near = { crest: 1 - soft(0.25, 0.65, k), neck: soft(0.25, 0.65, k) * mix(1, 0.4, soft(0.6, 1, k)), body: 0.6 * soft(0.6, 1, k) }, far = k < 0.85 ? { maneB: 1 - soft(0.2, 0.7, k), maneA: soft(0.2, 0.7, k) } : near, s = i % 6 === 5 ? -1 : 1;
        loft([ring(-0.8 * s, y - 1.4, z, 2, 1, 1, near), ring(s * w * 0.45, y + 0.9, z - 0.4, 2.3, 1.2, 1.2, near), ring(s * (w + 0.7), y - drop * 0.4, z - 1.2 + j, 2.1, 1, 1, far === near ? near : halves(near, far)), ring(s * (w + 1.5), y - drop * 0.8, z - 2.4 + j * 2, 1.5, 0.8, 0.8, far), ring(s * (w + 1.2), y - drop, z - 2.8 + j * 2, 0.3, 0.2, 0.2, far)], () => hair(i), { sides: 7, cuts: 3, side: [0, 0.62, 0.78] });
    }
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.2; loft([ring(x * 0.5, 83, 42.5, 1.2, 0.8, 0.8, H), ring(x, 82, 48.4, 1.4, 0.8, 0.8, H), ring(x * 1.4, 77, 52.6, 1.1, 0.6, 0.6, H), ring(x * 1.6 + 0.4, 72.5 + i % 2 * 1.6, 55.4, 0.2, 0.2, 0.2, H)], () => hair(i), { sides: 6, cuts: 3 }); }
    const [A, Bt, Ct, D] = ['tailA', 'tailB', 'tailC', 'tailD'].map(n => ({ [n]: 1 }));
    for (let i = 0; i < 12; i++) { const g = i / 12 * TAU, r = i % 2 ? 2.6 : 1.3, x = Math.sin(g) * r, q = Math.cos(g) * r, j = noise(i * 2.3, 31) * 5; loft([ring(x * 0.3, 55.5, -31 + q * 0.2, 1.4, 1.2, 1.2, A), ring(x * 0.7, 53, -35.6 + q * 0.5, 1.7, 1.4, 1.4, A), ring(x, 46, -38 + q, 2, 1.7, 1.7, Bt), ring(x * 1.5, 35, -39 + q * 1.4, 2.3, 1.9, 1.9, Ct), ring(x * 1.7, 24, -38.6 + q * 1.6, 2, 1.6, 1.6, D), ring(x * 1.3, 13 + j, -37.6 + q * 1.2, 0.3, 0.3, 0.3, D)], () => hair(i), { sides: 7, cuts: 3 }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(I); return g;
}

// --- What he wears, and what does not bend ------------------------------------------------------------------------------------------------
const hard = (key, build, look = {}) => { const m = model(`kasztan.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hoop = (r, w) => new THREE.TorusGeometry(r, w, 8, 32), both = f => [-1, 1].flatMap(f);
const harness = () => [
    p(hoop(11.6, 2.5), LEATHER, 0, 53.5, 26.6, { rx: -0.6, sx: 0.96, sy: 1.12 }), p(hoop(12.4, 0.9), BRASS, 0, 54, 28.4, { rx: -0.6, sx: 0.96, sy: 1.14 }), p(hoop(1, 0.075), LEATHER, 0, 45.6, 8, { sx: 15.1, sy: 16.6, sz: 14 }), p(cushion(17, 3, 11, 1.4), RED, 0, 61, 8), p(cushion(13, 3.4, 7, 1.4), LEATHER, 0, 62.4, 8), // collar and hames, the girth, the pad on his back
    ...both(s => [p(ball(1.7, 10), BRASS, s * 4.4, 68.6, 19.6), p(cyl(0.9, 0.9, 6, 8), BRASS, s * 4.4, 65.5, 21.4, { rx: -0.6 }), p(hoop(1.5, 0.35), BRASS, s * 5, 65, 8), p(ball(1.7, 10), BRASS, s * 9.4, 42.4, 34.4),
        p(cushion(3, 3, 88, 1.3), SHAFT, s * 18.6, 37, -19), p(cyl(1.9, 1.9, 4, 12), BRASS, s * 18.6, 37, 25, { rx: Math.PI / 2 }), p(cushion(1.4, 12, 3.4, 0.5), LEATHER, s * 17.4, 42, 8, { rz: s * 0.18 }), p(tube([[s * 11.6, 47, 29], [s * 15.6, 42, 24], [s * 18.4, 37.5, 18]], 0.9, 10, 6), LEATHER), // shafts, and how he pulls them
        p(tube([[s * 15.4, 44, 7], [s * 16.6, 44, -8], [s * 16.8, 43.6, -20], [s * 13, 43, -30.6], [0, 42.6, -33.6]], 0.95, 30, 6), LEATHER), p(tube([[s * 16.4, 44, -16], [s * 11.5, 57, -20], [0, 62.4, -20]], 0.7, 14, 6), LEATHER), p(tube([[s * 5, 65, 8], [s * 6, 63.4, -20], [s * 9, 66, -60]], 0.42, 16, 5), LEATHER)]),
    p(tube([[0, 63.4, 6], [0, 62.4, -10], [0, 62.4, -22], [0, 58, -31]], 0.7, 14, 6), LEATHER)];
const bridle = () => [p(hoop(4.6, 0.55), LEATHER, 0, 64.6, 58.7, { rx: 0.72, sy: 0.92 }), p(hoop(6.2, 0.5), LEATHER, 0, 79, 46, { rx: -0.35, sy: 1.02 }), p(tube([[-5.6, 80, 47], [0, 82.6, 49.4], [5.6, 80, 47]], 0.6, 12, 6), RED),
    ...both(s => [p(tube([[s * 5.8, 79.4, 46], [s * 6.2, 73, 50], [s * 4.6, 64, 57.4], [s * 4, 60.4, 60]], 0.5, 14, 6), LEATHER), p(hoop(1.5, 0.35), BRASS, s * 4.4, 60.4, 60, { ry: Math.PI / 2 }), p(cushion(0.8, 5.4, 5, 0.4), LEATHER, s * 7.4, 76.4, 49.4, { ry: s * -0.35, rx: 0.5 }), p(ball(2.1, 10), RED, s * 6.2, 82, 46.4), p(ball(1, 8), 0xfff0cc, s * 7.6, 82.4, 47),
        p(ball(0.75, 8), 0x3a1d18, s * 2.5, 60, 66.2, { sy: 1.4, rx: 0.5 })])];
const eyes = () => both(s => [p(ball(1.75, 14), 0x1c120d, s * 5.1, 76.6, 51.4, { sy: 1.05 }), p(ball(0.5, 8), 0xffffff, s * 6.3, 77.4, 52.3)]), lids = () => both(s => [p(ball(2.05, 14), DEEP, s * 5, 76.6, 51.3)]);

// --- How he moves --------------------------------------------------------------------------------------------------------------------------
/** Per leg: when its turn comes in a walk (one hoof after another) and in a trot (two and two, crosswise). */
const WALK = [0.25, 0.75, 0, 0.5], TROT = [0.5, 1, 0, 0.5];
const angle = (z, y) => Math.atan2(z, -y);
export function horse() {
    const root = new THREE.Group(), bones = {}, list = NAMES.map(n => { const b = new THREE.Bone(), [up, x, y, z] = BONES[n], o = up ? BONES[up] : [0, 0, 0, 0]; b.position.set(x - o[1], y - o[2], z - o[3]); if (up) bones[up].add(b); return (bones[n] = b); });
    const mesh = new THREE.SkinnedMesh(skin(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide })); mesh.castShadow = true; mesh.frustumCulled = false; mesh.userData.noHit = true; mesh.add(bones.body); root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list));
    const worn = (bone, m) => { const [, x, y, z] = BONES[bone]; m.position.set(-x, -y, -z); bones[bone].add(m); return m; };
    worn('body', hard('harness', harness)); worn('head', hard('bridle', bridle)); worn('head', hard('eyes', eyes, { roughness: 0.15 })); const lid = worn('head', hard('lids', lids)); lid.visible = false;
    const reins = [-1, 1].map(s => { const bit = new THREE.Object3D(), m = hard('rein', () => [p(cyl(0.42, 0.42, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), LEATHER)]); bit.position.set(s * 4.8, 60.4 - 77, 60 - 43); bones.head.add(bit); root.add(m); return { s, bit, m }; });
    const legs = LEGS.map((l, i) => { const [A, B, C] = ['A', 'B', 'C'].map(k => BONES[l.id + k]), a = Math.hypot(B[2] - A[2], B[3] - A[3]), b = Math.hypot(C[2] - B[2], C[3] - B[3]); return { ...l, i, A, C, a, b, tA: angle(B[3] - A[3], B[2] - A[2]), tB: angle(C[3] - B[3], C[2] - B[2]), up: bones[`${l.id}A`], low: bones[`${l.id}B`], foot: bones[`${l.id}C`], was: false, z: 0, x0: 0, y: 0, roll: 0 }; });
    let last = null, turn = 0, time = Math.random() * 50, phase = 0, go = 0, fast = 0, vx = 0, vz = 0, spin = 0, still = 0, calling = 0, rest = 0, side = 1, tilt = 0, graze = 0, blink = 100, flick = 60, fly = 200, whip = 0, look = 0, bend = 0; const pose = { neck: 0, crest: 0, head: 0, jaw: 0, yaw: 0, lift: 0 }, _a = new THREE.Vector3(), _b = new THREE.Vector3();
    const ease = (from, to, k, dt) => from + (to - from) * (1 - Math.pow(1 - k, dt));
    /** The leg so that its fetlock is `y` above the ground and `z` ahead of where it stands at rest; roll: the hoof tips over its toe. */
    const reach = (l, x, y, z, roll, low, dz) => {
        const slide = z * 0.3, py = l.A[2] - low, pz = l.A[3] + slide + dz, ty = l.C[2] + y - py, tz = l.C[3] + z - pz, d = clamp(Math.hypot(ty, tz), Math.abs(l.a - l.b) + 1, l.a + l.b - 0.05), to = angle(tz, ty), s = l.hind ? -1 : 1;
        const A = to + s * Math.acos(clamp((l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d), -1, 1)), kz = Math.sin(A) * l.a, ky = -Math.cos(A) * l.a, B = angle(Math.sin(to) * d - kz, -Math.cos(to) * d - ky);
        l.up.position.z = l.A[3] + slide; l.up.rotation.set(l.tA - A, 0, clamp(x / 42, -0.4, 0.4)); l.low.rotation.x = l.tB - B - l.up.rotation.x; l.foot.rotation.x = roll - l.low.rotation.x - l.up.rotation.x;
    };
    const me = {
        root, bones, legs, get calm() { return go < 0.05; }, gait: () => (go < 0.05 ? 'stands' : fast > 0.5 ? 'trots' : 'walks'),
        step(dt, { x, z, yaw, scale = 1, heed = null, call = false }) {
            if (!dt) { last = { x, z, yaw }; } last ??= { x, z, yaw }; const c = Math.cos(yaw), s = Math.sin(yaw), dx = x - last.x, dz = z - last.z, k = 1 / Math.max(dt, 0.001) / scale; let turned = Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw)) / Math.max(dt, 0.001), down = 0; if (!dt) turned = 0; last = { x, z, yaw }; time += dt / 60;
            vx = ease(vx, (dx * c - dz * s) * k, 0.25, dt); vz = ease(vz, (dx * s + dz * c) * k, 0.25, dt); spin = ease(spin, turned, 0.25, dt);
            const v = Math.hypot(vx, vz), moves = v > 0.06; go = ease(go, moves ? 1 : 0, moves ? 0.12 : 0.07, dt); fast = ease(fast, soft(1.25, 1.9, Math.abs(vz)), 0.05, dt); still = moves ? 0 : still + dt;
            // Where the hooves are: on the ground they go back exactly as fast as he goes ahead
            const long = mix(clamp(26 + v * 38, 26, 66), 92, fast), duty = mix(0.64, 0.42, fast), high = mix(5.5, 10, fast); if (moves) phase = (phase + v / long * dt) % 1; else if (go > 0.05) phase = (phase + 0.012 * go * dt) % 1;
            const ux = v > 0.02 ? vx / v : 0, uz = v > 0.02 ? vz / v : 1, bob = Math.cos((phase + (fast > 0.5 ? 0.02 : 0.1)) * 2 * TAU) * mix(0.6, 1.9, fast) * go, low = mix(0, 1.6, go) - bob + rest * 0.7;
            const swayed = Math.sin(phase * TAU) * go; bones.body.position.set(swayed * mix(0.9, 0.2, fast), 46 - low, 0); bones.body.rotation.set(Math.sin(phase * 2 * TAU + 0.6) * 0.016 * go, clamp(spin * 3, -0.1, 0.1), swayed * mix(0.035, 0.01, fast) + rest * side * 0.03);
            for (const l of legs) {
                const f = (phase + 1 - mix(WALK[l.i], TROT[l.i], fast) + 1) % 1, on = f < duty, half = long * duty / 2; let along, y, roll;
                if (on) { const q = f / duty; along = half * (1 - 2 * q); roll = soft(0.72, 1, q) * 0.7; y = roll * 3.4; } else { const q = (f - duty) / (1 - duty), e = q * q * (3 - 2 * q); along = half * (2 * e - 1); y = Math.sin(Math.pow(q, 0.8) * Math.PI) * high * (l.hind ? 0.8 : 1) + (1 - q) * (1 - q) * 2.4; roll = q < 0.85 ? mix(0.7, 1.5, Math.sin(Math.min(1, q / 0.85) * Math.PI)) * (1 - soft(0.55, 0.85, q)) - 0.18 * soft(0.55, 0.85, q) : -0.18 * (1 - q) / 0.15; }
                if (on && !l.was && go > 0.5) down++; l.was = on; let fx = along * ux * go, fz = along * uz * go; y *= go; roll *= go; if (spin) fx += clamp(along * spin * l.A[3] / Math.max(0.3, v), -8, 8) * go;
                if (l.hind && rest > 0.01 && Math.sign(l.x) === side) { roll += rest * 0.75; y += rest * 3.4; fz += rest * 4; } if (!l.hind && l.x > 0 && pose.lift > 0.01) { y += pose.lift * 9; fz += pose.lift * 9; roll += pose.lift * 0.9; }
                fz -= graze * (l.hind ? 0 : l.x > 0 ? -5 : 5); reach(l, fx - bones.body.position.x, y, fz, roll, low, 0);
            }
            // His mood: he answers a call, looks round, rests, grazes
            if (call) calling = 100; calling -= dt; const calls = calling > 0, wants = still > 420 && !calls && Math.sin(time * 0.21) > -0.55; graze = ease(graze, wants && still > 420 ? 1 : 0, wants ? 0.018 : 0.05, dt); if (still < 60) tilt = 0; else if (still > 150 && (tilt -= dt) <= 0) { tilt = 500 + Math.random() * 500; side = -side; } rest = ease(rest, still > 150 && tilt > 60 && !calls ? 1 : 0, 0.05, dt); pose.lift = ease(pose.lift, still > 30 && still < 120 && !calls ? Math.max(0, Math.sin((still - 30) / 90 * TAU * 1.5)) : 0, 0.2, dt);
            let aside = clamp(spin * 9, -0.6, 0.6); if (heed && !moves && graze < 0.3) { const hx = heed.x - x, hz = heed.z - z, a = Math.atan2(hx * c - hz * s, hx * s + hz * c); if (Math.hypot(hx, hz) < 420 && Math.abs(a) < 2.5) aside = clamp(a, -1.25, 1.25); } look = ease(look, aside, 0.045, dt);
            const nod = Math.sin(phase * 2 * TAU + 1.1) * go * mix(0.075, 0.02, fast), chew = graze > 0.8 ? Math.max(0, Math.sin(time * 9)) * 0.16 : 0, bite = graze * Math.sin(time * 1.3) * 0.05, shake = calls ? Math.sin(calling * 0.7) * 0.1 * soft(0, 30, calling) : 0;
            pose.neck = ease(pose.neck, calls ? -0.26 : graze > 0.02 && wants ? 1.0 : rest * 0.12 + mix(0, -0.06, fast), 0.07, dt); pose.crest = ease(pose.crest, calls ? -0.12 : graze > 0.02 && wants ? 0.8 : rest * 0.1, 0.07, dt); pose.head = ease(pose.head, calls ? -0.42 : graze > 0.02 && wants ? -0.92 : mix(0, 0.14, fast), 0.07, dt); pose.jaw = ease(pose.jaw, calls ? 0.2 + 0.07 * Math.sin(calling * 0.9) : chew, 0.3, dt);
            const breath = Math.sin(time * mix(1.7, 5, go)); bones.belly.scale.set(1 + breath * 0.016, 1 + breath * 0.012, 1); bones.neck.rotation.set(pose.neck + nod + bite, look * 0.34, 0); bones.crest.rotation.set(pose.crest + nod * 0.4, look * 0.36, shake * 0.4); bones.head.rotation.set(pose.head - nod * 1.1 - bite, look * 0.3, shake); bones.jaw.rotation.x = pose.jaw;
            if ((flick -= dt) <= 0) { flick = 50 + Math.random() * 160; bend = Math.random() < 0.5 ? -1 : 1; } const ear = Math.max(0, 1 - Math.abs(flick - 12) / 12); bones.earL.rotation.set(calls ? 0.25 : -0.1 - fast * 0.15, bend < 0 ? ear * 1.1 : 0, 0.12 - (bend < 0 ? ear * 0.3 : 0)); bones.earR.rotation.set(calls ? 0.25 : -0.1 - fast * 0.15, bend > 0 ? -ear * 1.1 : 0, -0.12 + (bend > 0 ? ear * 0.3 : 0));
            if ((blink -= dt) <= 0) blink = 90 + Math.random() * 220; lid.visible = blink < 8;
            // Hair comes after him: the mane beats with the gait, the tail streams out in a trot and chases flies when he stands
            const beat = Math.sin(phase * 2 * TAU - 0.9) * go * mix(0.1, 0.3, fast), wind = Math.sin(time * 1.9) * 0.05; bones.maneA.rotation.set(-fast * 0.16 - pose.neck * 0.4, 0, wind + beat + 0.12 * fast); bones.maneB.rotation.set(-fast * 0.2 - (pose.neck + pose.crest) * 0.34, 0, wind * 1.3 + beat * 1.2 + 0.16 * fast);
            if ((fly -= dt) <= 0) { fly = 130 + Math.random() * 260; whip = 70; } whip -= dt; const lash = whip > 0 && go < 0.5 ? Math.sin((70 - whip) / 70 * TAU * 1.5) * soft(0, 25, whip) : 0; ['tailA', 'tailB', 'tailC', 'tailD'].forEach((n, i) => { const late = i * 0.55; bones[n].rotation.set(fast * [0.42, 0.2, 0.05, -0.1][i] + Math.sin(phase * 2 * TAU - late) * 0.07 * go * (1 + fast), 0, lash * [0.35, 0.45, 0.5, 0.4][i] + Math.sin(time * 1.4 - late) * 0.05 + Math.sin(phase * TAU - late) * 0.1 * go); });
            root.updateMatrixWorld(true); for (const { s: q, bit, m } of reins) { root.worldToLocal(bit.getWorldPosition(_a)); m.position.set(q * 5 + bones.body.position.x, 65 - low, 8); _b.copy(_a); root.localToWorld(_b); m.lookAt(_b); m.scale.set(1, 1, m.position.distanceTo(_a)); }
            turn = down; return turn;
        },
    };
    return me;
}
