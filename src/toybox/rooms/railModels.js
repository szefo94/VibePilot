/**
 * What runs and moves on the cellar's railway. Models only: origins on top of the rails with +z ahead; railPlay.js and railLate.js
 * say what they do.
 *
 *   engine                 Zuzia: { root, body, roll(d) }: roll turns the wheels by a distance
 *   wagon(kind)            'coal' | 'sand' | 'sleeper': { root, roll(d) }, 60 long
 *   late                   the Late One: { root, body, faces: [front, back], plates: [3], lamps: [2], roll(d) }, 104 long. He has a face at either
 *                          end; under his armour he is midnight blue. A face: { lids: [2], brows: [2], mouth, set(k, shut) }: k 0 sad … 1 angry
 *   plate                  one of his armour plates by itself (a span of the viaduct, as it turns out)
 *   handcar                { root, beam, mice: [2], roll(d) }
 *   crane                  the water crane between two tracks: { root, arm, drop }
 *   lever, chevron, ring   the lever beside a set of points; the glowing arrows on the track; the ring round the points in hand
 *   cheese, cushions       what lies at the end of a siding
 *   hands                  the hands of the station clock: [hour, minute], origin at the axle, pointing up
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, STEEL = 0xb9c2cc, DARK = 0x24272d, RED = 0xc8352a, TEAL = 0x23797d, BRASS = 0xe0b252, CREAM = 0xf6ecd2, OAK = 0x9a6a3c, NIGHT = 0x27407e, IRON = 0x30333b, GOLD = 0xf2cf62;
const smooth = (key, build, look = {}) => { const m = model(`rail.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.42, metalness: 0.1, ...look }); m.userData.noHit = true; return m; };
const lit = (key, build, color) => { const m = smooth(key, build, { roughness: 1, metalness: 0 }); m.castShadow = false; m.material.emissive.set(color); m.material.emissiveIntensity = 0.85; return m; };
const lathe = (points, n = 26) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const LIE = { rx: Math.PI / 2 }, ACROSS = { rz: Math.PI / 2 };

/** A pair of wheels on their axle, spokes and all. */
const pair = (r, color) => smooth(`pair.${r}.${color}`, () => [p(cyl(1.4, 1.4, 27, 8), DARK, 0, 0, 0, ACROSS), ...[-1, 1].flatMap(s => [p(new THREE.TorusGeometry(r - 1, 1.3, 8, 26), STEEL, s * 13, 0, 0, { ry: Math.PI / 2 }), p(cyl(r + 1, r + 1, 1, 26), STEEL, s * 11.6, 0, 0, ACROSS), p(cyl(r * 0.26, r * 0.26, 4, 12), color, s * 13.4, 0, 0, ACROSS), ...Array.from({ length: 6 }, (_, i) => p(box(1.6, r * 1.7, 1.5), color, s * 13, 0, 0, { rx: i / 6 * Math.PI }))])]);
function wheels(root, list, color) { const all = list.map(([z, r]) => ({ r, m: hung(root, pair(r, color), 0, r, z) })); return d => { for (const w of all) w.m.rotation.x += d / w.r; }; }
/** The buffer beam with its two buffers and a hook, at z, looking along `s`. */
const beam = (z, s, color) => [p(cushion(31, 7, 3, 1), color, 0, 14, z), ...[-1, 1].flatMap(q => [p(cyl(1.8, 1.8, 4, 10), DARK, q * 9.5, 14, z + s * 3, LIE), p(cyl(3.8, 3.8, 1.4, 16), STEEL, q * 9.5, 14, z + s * 5, LIE)]), p(tube([[0, 13, z + s], [0, 13, z + s * 4], [0, 10.5, z + s * 5], [0, 10, z + s * 3]], 0.9, 8), DARK)];

// --- Zuzia ----------------------------------------------------------------------------------------------------------------------------------
export function engine() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    body.add(smooth('zuzia', () => {
        const out = [p(cushion(27, 5, 68, 2), RED, 0, 17), ...beam(34, 1, RED), ...beam(-34, -1, RED), p(cyl(12.5, 12.5, 42, 32), TEAL, 0, 33, 9, LIE), p(cyl(13.2, 13.2, 4, 32), DARK, 0, 33, 29, LIE), p(cyl(11.6, 12.4, 2.6, 32), CREAM, 0, 33, 32, LIE)];
        for (const z of [-8, 4, 16]) out.push(p(new THREE.TorusGeometry(12.6, 0.8, 8, 36), BRASS, 0, 33, z));
        out.push(p(lathe([[0, 0], [5.4, 0], [4, 3], [3.8, 14], [6, 17], [7, 20], [6.4, 22], [4.4, 22], [4.2, 16], [0, 16]]), DARK, 0, 43, 25), p(new THREE.TorusGeometry(6.6, 0.8, 8, 24), BRASS, 0, 63.4, 25, LIE), p(lathe([[0, 0], [6, 0], [6.4, 4], [5.4, 8], [3, 10.4], [0, 11]]), BRASS, 0, 44, 8), p(cyl(1.4, 2, 7, 10), BRASS, 0, 48, -4), p(ball(2.2, 10), BRASS, 0, 52, -4));
        // The cab: open windows, a curved roof
        out.push(p(cushion(28, 17, 3, 1), TEAL, 0, 28, -11), p(cushion(28, 17, 3, 1), TEAL, 0, 28, -32), ...[-1, 1].flatMap(s => [p(cushion(3, 17, 24, 1), TEAL, s * 13, 28, -21), p(cushion(2.4, 18, 3, 1), TEAL, s * 13, 44, -11), p(cushion(2.4, 18, 3, 1), TEAL, s * 13, 44, -32), p(box(0.8, 9, 14), CREAM, s * 14.8, 28, -21), p(cushion(2, 1.8, 24, 0.8), BRASS, s * 13.6, 37, -21)]));
        out.push(p(profile([[-18, 0], [-15, 3.4], [-8, 6], [0, 7], [8, 6], [15, 3.4], [18, 0]], 32, 0.8), RED, 0, 52, -22), p(cushion(20, 12, 2, 1), DARK, 0, 40, -11.5), p(cyl(3, 3, 2, 14), 0xffa040, 0, 33, -13.4, LIE));
        for (const s of [-1, 1]) out.push(p(cushion(4, 11, 26, 2), TEAL, s * 13, 24, 6), p(cushion(2, 2, 34, 0.8), BRASS, s * 15.4, 22, 4), p(cyl(3.6, 3.6, 13, 14), DARK, s * 14, 13, 24, LIE), p(tube([[s * 11.4, 38, -6], [s * 13.4, 40, 4], [s * 12.8, 40, 28]], 0.8, 14), BRASS));
        // Her face: big eyes, red cheeks, a smile
        for (const s of [-1, 1]) out.push(p(ball(4.4, 18), 0xffffff, s * 5, 36.4, 32.4, { sz: 0.5 }), p(ball(2.1, 12), 0x1d2a3a, s * 4.6, 36.2, 34.4, { sz: 0.5 }), p(ball(0.7, 8), 0xffffff, s * 4 + 0.6, 37.2, 35.4), p(ball(2.4, 12), 0xf08a7a, s * 8, 30.4, 32.8, { sz: 0.3 }), p(tube([[s * 2.4, 42.4, 33.2], [s * 5, 43.4, 33.2], [s * 7.6, 42.2, 33]], 0.7, 8), DARK));
        out.push(p(ball(1.8, 12), 0xf0b89a, 0, 33.2, 34, { sz: 0.8 }), p(tube([[-4.6, 29.4, 33.6], [-2, 27.4, 34], [2, 27.4, 34], [4.6, 29.4, 33.6]], 0.8, 12), 0x8a2a22));
        out.push(p(cyl(3.4, 3.4, 4, 18), BRASS, 0, 49, 31, LIE)); return out;
    }));
    body.add(lit('zuzia.lamp', () => [p(cyl(2.8, 2.8, 1, 18), 0xfff2c0, 0, 49, 33.4, LIE)], 0xffe9a0));
    return { root, body, roll: wheels(root, [[-24, 8], [-4, 8], [16, 8], [28, 5]], RED) };
}

// --- The wagons -------------------------------------------------------------------------------------------------------------------------------
const deck = (color, rim) => [p(cushion(27, 4, 56, 1.4), DARK, 0, 14.6), ...beam(28, 1, color), ...beam(-28, -1, color), ...[-1, 1].map(s => p(cushion(2, 2, 54, 0.8), rim, s * 13.6, 17.4))];
/** A heap in a box: lumps of `colors` over a rounded back. */
const heap = (color, colors, n, r) => [p(cushion(23, 9, 48, 4), color, 0, 33), ...Array.from({ length: n }, (_, i) => { const a = i * 2.399, k = Math.sqrt((i + 0.5) / n), x = Math.cos(a) * k * 9.4, z = Math.sin(a) * k * 22; return p(new THREE.DodecahedronGeometry(r * (0.7 + (i * 7 % 5) / 8)), colors[i % colors.length], x, 38 + (1 - k * k) * 5, z, { rx: i, ry: i * 2 }); })];
const LOADS = {
    coal: () => [...deck(0x3a3f4a, BRASS), ...[-1, 1].flatMap(s => [p(cushion(2.6, 18, 54, 1), 0x4a515e, s * 13, 27), ...[-20, -7, 7, 20].map(z => p(cushion(1.8, 18, 2, 0.6), DARK, s * 14.6, 27, z)), p(cushion(27, 18, 2.6, 1), 0x4a515e, 0, 27, s * 26)]), ...heap(0x17181c, [0x1c1d22, 0x2a2c33, 0x121317], 46, 3.4)],
    sand: () => [...deck(0xb8752a, BRASS), ...[-1, 1].flatMap(s => [p(cushion(2.6, 16, 54, 1), 0xe0a040, s * 13, 26), p(cushion(27, 16, 2.6, 1), 0xe0a040, 0, 26, s * 26), p(tube([[s * 9, 14, -10], [s * 13, 8, -12], [s * 13.4, 3, -13]], 1.6, 10), STEEL), p(cushion(0.8, 7, 20, 1), CREAM, s * 14.6, 26)]), p(cushion(23, 8, 48, 4), 0xe9cf8c, 0, 31), p(new THREE.ConeGeometry(11, 10, 26), 0xefd89a, 0, 39, -8), p(new THREE.ConeGeometry(9, 8, 26), 0xe4c884, 0, 38, 11), p(cushion(6, 1, 9, 0.4), RED, 5, 41, 13, { rz: -0.5, rx: 0.3 }), p(cyl(0.9, 0.9, 12, 8), OAK, 8, 46, 15, { rz: -0.4 })],
    sleeper: () => {
        const out = [...deck(NIGHT, GOLD), p(cushion(27, 27, 54, 2), NIGHT, 0, 30.6), p(profile([[-16, 0], [-14, 4], [-7, 7], [0, 8], [7, 7], [14, 4], [16, 0]], 58, 1), CREAM, 0, 43, 0), ...[-1, 1].flatMap(s => [p(cushion(1, 1.6, 52, 0.4), GOLD, s * 13.8, 24), p(cushion(1, 1.6, 52, 0.4), GOLD, s * 13.8, 41)])];
        for (const s of [-1, 1]) for (const z of [-19, -6.4, 6.4, 19]) out.push(p(cushion(1.4, 11, 9, 1), GOLD, s * 13.7, 33, z), p(cushion(1, 3.4, 8, 0.6), 0xe88aa8, s * 14.6, 36.6, z)); // curtains half drawn
        for (const z of [-14, 4]) out.push(p(cyl(2, 2.4, 6, 12), DARK, 5, 52, z)); return out;
    },
};
export function wagon(kind) {
    const root = new THREE.Group(); root.add(smooth(`wagon.${kind}`, LOADS[kind]));
    if (kind === 'sleeper') root.add(lit('wagon.windows', () => [-1, 1].flatMap(s => [-19, -6.4, 6.4, 19].map(z => p(box(0.8, 6, 6.8), 0xffe9b0, s * 14.3, 31.4, z))), 0xffc870));
    return { root, roll: wheels(root, [[-19, 6], [19, 6]], kind === 'sand' ? 0xe0a040 : STEEL) };
}

// --- The Late One -----------------------------------------------------------------------------------------------------------------------------------
const PLATE = () => [p(profile([[-19, -14], [-19, 2], [-14, 11], [0, 15], [14, 11], [19, 2], [19, -14], [16, -14], [16, 1], [12, 8], [0, 12], [-12, 8], [-16, 1], [-16, -14]], 30, 0.6), IRON), ...[-1, 1].flatMap(s => [-12, 12].flatMap(z => [[19.4, -10], [19.4, 0], [14.8, 9.6]].map(([x, y]) => p(ball(1.2, 8), STEEL, s * x, y, z)))), ...[-13.6, 13.6].map(z => p(profile([[-20, -14], [-20, 2.4], [-14.6, 12], [0, 16.2], [14.6, 12], [20, 2.4], [20, -14], [18, -14], [18, 2], [13, 10], [0, 14], [-13, 10], [-18, 2], [-18, -14]], 3, 0.4), 0x43474f, 0, 0, z))];
export const plate = () => smooth('late.plate', PLATE, { roughness: 0.5, metalness: 0.4 });
function face(at) {
    const g = new THREE.Group(); g.position.set(0, 34, at * 49); g.rotation.y = at > 0 ? 0 : Math.PI;
    g.add(smooth('late.face', () => [p(cyl(14, 14, 3, 34), 0x9aa3b4, 0, 0, 0, LIE), p(new THREE.TorusGeometry(14, 1.4, 10, 36), GOLD), ...[-1, 1].flatMap(s => [p(ball(4.8, 18), 0xfdf6e0, s * 5.6, 3, 1.4, { sz: 0.5 }), p(tube([[s * 1.8, -2, 2.4], [s * 5.6, -4.4, 2.8], [s * 9.4, -2, 2.2]], 0.8, 10), 0x5a5f86), p(tube([[s * 2.6, -3.6, 2.2], [s * 5.6, -5.8, 2.6], [s * 8.6, -3.8, 2]], 0.5, 10), 0x6d7296)]), p(ball(2, 12), 0x7f889c, 0, -0.6, 2.4)])); // rings under his eyes: he has not slept
    const eyes = [-1, 1].map(s => hung(g, lit('late.pupil', () => [p(ball(2.3, 12), 0xff8a30, 0, 0, 0, { sz: 0.5 }), p(ball(1, 8), 0x201010, 0, 0, 1)], 0xff6a10), s * 5.4, 2.6, 3.4)), lids = [-1, 1].map(s => hung(g, smooth('late.lid', () => [p(new THREE.SphereGeometry(5.3, 18, 8, 0, TAU, 0, Math.PI / 2), 0x868fa3, 0, 0, 0, { sz: 0.62 })]), s * 5.6, 3, 1.4));
    const brows = [-1, 1].map(s => hung(g, smooth('late.brow', () => [p(cushion(9, 2.2, 2.4, 1), DARK)]), s * 5.8, 9.4, 3)), mouths = [smooth('late.mouth.sad', () => [p(tube([[-5, -10.6, 2], [-2, -8.6, 2.6], [2, -8.6, 2.6], [5, -10.6, 2]], 0.9, 12), 0x3a2030)]), smooth('late.mouth.cross', () => [p(cushion(12, 4.4, 1.6, 1.6), 0x2a1020, 0, -9, 2), ...[-4, -1.4, 1.4, 4].map(x => p(box(2, 2, 1), CREAM, x, -8, 3))]), smooth('late.mouth.smile', () => [p(tube([[-5, -8, 2], [-2, -10, 2.6], [2, -10, 2.6], [5, -8, 2]], 0.9, 12), 0x3a2030)])]; for (const m of mouths) g.add(m);
    return { g, eyes, set(k, shut = 0.25, glad = false) { brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (-0.45 + 0.95 * k); b.position.y = 10.4 - 2 * k; }); lids.forEach(l => { l.rotation.x = -1.5 + 1.7 * shut; }); eyes.forEach(e => { e.visible = shut < 0.85; }); mouths.forEach((m, i) => { m.visible = i === (glad ? 2 : k > 0.55 ? 1 : 0); }); } };
}
export function late() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    body.add(smooth('late', () => {
        const out = [p(cushion(29, 6, 96, 2), DARK, 0, 17), ...beam(49, 1, 0x7a1f1c), ...beam(-49, -1, 0x7a1f1c), p(cyl(14, 14, 92, 34), NIGHT, 0, 34, 0, LIE), p(cushion(31, 34, 26, 3), NIGHT, 0, 38), p(profile([[-19, 0], [-16, 4], [-8, 7], [0, 8], [8, 7], [16, 4], [19, 0]], 32, 0.8), DARK, 0, 55, 0)];
        for (const s of [-1, 1]) { out.push(p(lathe([[0, 0], [7, 0], [5, 3], [5, 15], [8, 19], [8, 22], [5.4, 22], [5, 17], [0, 17]]), DARK, 0, 45, s * 34), p(lathe([[0, 0], [6, 0], [6.4, 4], [4, 8], [0, 9]]), GOLD, 0, 47, s * 19), p(cyl(3.6, 3.6, 5, 18), GOLD, 0, 52, s * 46, LIE)); for (const z of [22, 30, 42]) out.push(p(new THREE.TorusGeometry(14.2, 0.7, 8, 36), GOLD, 0, 34, s * z)); for (const q of [-1, 1]) out.push(p(cushion(1.2, 12, 14, 1), GOLD, q * 15.6, 44, 0), p(cushion(2, 2, 90, 0.8), GOLD, q * 14.4, 21, 0), p(cyl(4.6, 4.6, 15, 16), DARK, q * 15, 13, s * 38, LIE)); }
        for (let i = 0; i < 26; i++) { const a = -1 + (i * 0.618 % 1) * 2, z = ((i * 7) % 26 - 13) * 3.4; if (Math.abs(z) > 15) out.push(p(ball(0.8 + (i % 3) * 0.3, 6), 0xfff2c0, Math.sin(a * 1.4) * 14, 34 + Math.cos(a * 1.4) * 14, z)); } // stars, painted on when he was new
        return out;
    }));
    const lamps = [1, -1].map(s => hung(body, lit(`late.lamp.${s}`, () => [p(cyl(3.2, 3.2, 1, 18), 0xffd0a0, 0, 0, 0, LIE)], 0xff9040), 0, 52, s * 49)), faces = [face(1), face(-1)], plates = [30, 0, -30].map(z => hung(body, plate(), 0, z ? 36 : 44, z)); for (const f of faces) body.add(f.g);
    return { root, body, faces, plates, lamps, roll: wheels(root, [[-40, 6], [-24, 9], [-6, 9], [12, 9], [30, 9], [42, 6]], 0x7a1f1c) };
}

// --- The mice ------------------------------------------------------------------------------------------------------------------------------------
export function handcar() {
    const root = new THREE.Group(); root.add(smooth('handcar', () => [p(cushion(27, 4, 36, 1.4), OAK, 0, 13), ...[-12, -4, 4, 12].map(z => p(box(26, 0.6, 7), 0xb98650, 0, 15.2, z)), ...beam(18, 1, RED), ...beam(-18, -1, RED), p(new THREE.ConeGeometry(7, 14, 4), RED, 0, 22), p(cyl(1, 1, 8, 8), STEEL, 0, 27, 0, ACROSS)]));
    const bar = hung(root, smooth('handcar.beam', () => [p(cushion(2.4, 2.4, 30, 1), STEEL), ...[-1, 1].map(s => p(cyl(1, 1, 16, 8), OAK, 0, 0, s * 15, ACROSS))]), 0, 29, 0);
    const mice = [0, 1].map(i => { const g = new THREE.Group(); g.position.set(0, 15, i ? -13 : 13); g.rotation.y = i ? 0 : Math.PI; g.add(smooth(`mouse.${i}`, () => { const FUR = i ? 0xa08c7c : 0x8d93a0; return [p(ball(6, 18), FUR, 0, 6, 0, { sy: 1.2 }), p(ball(4.8, 16), i ? 0x4a6ac0 : 0xc8352a, 0, 5.2, 0.8, { sy: 1.1, sz: 1.1 }), p(ball(4.6, 18), FUR, 0, 15, 1.4), p(new THREE.ConeGeometry(2.8, 6, 16), FUR, 0, 14.2, 6, { rx: Math.PI / 2 }), p(ball(1, 8), 0xf08a9a, 0, 14.4, 9), ...[-1, 1].flatMap(s => [p(cyl(3.4, 3.4, 0.8, 18), FUR, s * 4.2, 19.4, 0, LIE), p(cyl(2.4, 2.4, 1, 16), 0xf0a8b0, s * 4.2, 19.4, 0.2, LIE), p(ball(0.9, 8), 0x101014, s * 2, 16.4, 5), p(tube([[s * 5, 9, 1], [s * 6.4, 12, 5], [s * 4, 13.6, 9]], 1.1, 8), FUR)]), p(tube([[0, 3, -5], [3, 2, -10], [-2, 4, -15], [2, 8, -17]], 0.7, 16), 0xf0a8b0), p(cyl(4, 4.6, 2.6, 18), DARK, 0, 20.4, 0.4, { rx: -0.2 }), p(cushion(6, 0.8, 4, 0.4), DARK, 0, 19.4, 4.4)]; }, { roughness: 0.85 })); root.add(g); return g; });
    return { root, beam: bar, mice, roll: wheels(root, [[-11, 6], [11, 6]], RED) };
}

// --- Beside the track -------------------------------------------------------------------------------------------------------------------------------
export function crane() {
    const root = new THREE.Group(); root.add(smooth('crane', () => [p(cyl(7, 8.6, 4, 20), DARK, 0, 2), p(cyl(3.6, 4.4, 66, 18), 0x3f7f5a, 0, 36), ...[10, 34, 62].map(y => p(cyl(5, 5, 2.6, 18), BRASS, 0, y)), p(ball(5, 16), BRASS, 0, 71)]));
    const arm = new THREE.Group(); arm.position.y = 66; root.add(arm);
    arm.add(smooth('crane.arm', () => [p(cyl(3, 3, 32, 14), 0x3f7f5a, 0, 0, 14, LIE), p(cyl(4, 3, 9, 16), BRASS, 0, -3, 29), p(tube([[0, 4, 0], [0, 12, 10], [0, 4, 24]], 0.8, 10), BRASS), p(cyl(3.4, 4.2, 9, 16, 1, true), 0x6a4a34, 0, -10, 29)]));
    const drop = hung(arm, lit('crane.drop', () => [p(ball(4.4, 16), 0x6ac8ff, 0, -2), p(new THREE.ConeGeometry(3.6, 7, 16), 0x6ac8ff, 0, 3)], 0x2a90e0), 0, 22, 0);
    return { root, arm, drop };
}
export function lever() {
    const root = new THREE.Group(); root.add(smooth('lever', () => [p(cushion(9, 4, 9, 1), DARK, 0, 2), p(cyl(0.8, 0.8, 20, 8), STEEL, 0, 14)]));
    const disc = hung(root, lit('lever.disc', () => [p(profile([[-2.4, -7], [2.4, -7], [2.4, 0], [6.4, 0], [0, 8], [-6.4, 0], [-2.4, 0]], 1.6), 0xffffff)], 0x888888), 0, 27, 0); disc.rotation.order = 'YXZ'; return { root, disc };
}
const flat = (key, build, color, opacity) => { const m = model(`rail.${key}`, build); m.material.dispose(); m.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }); m.castShadow = false; m.userData.noHit = true; return m; };
/** Lying on the track, its tip along +z. */
export const chevronGeo = () => { const s = new THREE.Shape([[-9, -7], [0, 3], [9, -7], [9, -1], [0, 9], [-9, -1]].map(q => new THREE.Vector2(...q))), g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); return g; };
export const ring = () => flat('ring', () => [p(new THREE.TorusGeometry(30, 2.6, 8, 48), 0xffffff, 0, 0, 0, LIE)], 0x7dffa0, 0.9);
export const cheese = () => smooth('cheese', () => [p(profile([[-16, 0], [18, 0], [18, 15], [-16, 5]], 24, 1.4), 0xf6c23c, 0, 0, 0), ...[[-4, 5, 12.2, 3], [8, 8, 12.4, 4], [12, 3, 12.2, 2], [0, 4, -12.2, 3], [9, 9, -12.2, 3.4]].map(([x, y, z, r]) => p(cyl(r, r, 1.6, 14), 0xd99a20, x, y, z, LIE))], { roughness: 0.7 });
export const cushions = i => smooth(`cushions.${i}`, () => [p(cushion(52, 20, 26, 9, 3), [0xd8586a, 0x5a8ad0, 0x7ab05a][i], 0, 10), p(cushion(44, 18, 24, 8, 3), CREAM, 4, 27, -2, { ry: 0.15 }), p(cushion(36, 14, 22, 7, 3), [0xf0a8b0, 0xa8c8f0, 0xc8e0a0][i], -4, 42, 1, { ry: -0.2 })], { roughness: 0.95, metalness: 0 });
export const hands = () => [smooth('hand.hour', () => [p(cushion(2.6, 13, 1.2, 0.5), DARK, 0, 5.5)]), smooth('hand.minute', () => [p(cushion(1.8, 19, 1.2, 0.5), DARK, 0, 8.5)])];
