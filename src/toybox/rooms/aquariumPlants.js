/**
 * What grows in the aquarium: ribbons as high as the tank, broad leaves on stalks, red stems, a lawn, moss on the wood and the stones, and duckweed on the
 * surface. All of it is one list of leaves, each a strip of a few faces, and bends in the current: how far a corner gives way is kept in the alpha of its
 * colour, so what sits high up on the wood stays there. Nothing of it is solid, and no shot hits it.
 *
 *   plants(places)   → meshes. `places`: more spots for moss, [x, y, z, nx, ny, nz, size] each, with the way out of what it grows on
 *   shade(x, z)      how dark the gravel is under them, 0 … 1
 * Nothing three.js is built when this module loads.
 */
import { stream } from '../../world/roomKit.js';
import { FLOOR, ware } from './aquariumKit.js';
import { AQUA } from './aquariumMap.js';
import { F, TAU, level } from './deepKit.js';
import { slim } from './lookKit.js';
import { WAVES } from './waterKit.js';

const { x: X, z: Z } = AQUA, GREENS = [0x58a83c, 0x74c04a, 0x3f8f48, 0x92d05a], MOSSES = [0x4f8a30, 0x6aa63c, 0x3d7a38], FULL = 40; // how far a corner of alpha 0 goes
const SWAY = `#ifdef USE_COLOR_ALPHA
    { float give = (1.0 - color.a) * ${FULL.toFixed(1)}; transformed.x += give * (0.75 * sin(uTime * 0.8 + position.x * 0.009 + position.z * 0.012 - position.y * 0.008) + 0.25 * sin(uTime * 1.9 + position.x * 0.05)); transformed.z += give * 0.6 * sin(uTime * 0.67 + position.z * 0.01 - position.y * 0.01); }
#endif`;
const FLOAT = `{ vec3 w = position; transformed.y += ${WAVES.map(([a, b, w, k]) => `${k.toFixed(3)} * sin(${a.toFixed(4)} * w.x + ${b.toFixed(4)} * w.z + ${w.toFixed(3)} * uTime)`).join(' + ')}; }`;
const KINDS = { ribbon: 0, broad: 1, red: 2 };
const taken = (x, z) => Math.hypot(x - AQUA.castle[0], z - AQUA.castle[1]) < 235 || Math.hypot(x - AQUA.cave[0], z - AQUA.cave[1]) < 185 || Math.hypot(x - AQUA.filter.x, z - AQUA.filter.z) < 130 || Math.hypot(x - AQUA.intake[0], z - AQUA.intake[2]) < 120 || Math.hypot(x - AQUA.jug[0], z - AQUA.jug[1]) < 110;
const beds = [];
export const shade = (x, z) => { let k = 0; for (const [a, b, r, d] of beds) { const q = Math.hypot(x - a, z - b) / r; if (q < 1) k = Math.max(k, d * (1 - q * q)); } return k; };

/** Leaves as triangles. leaf(): a strip from (x, y, z), `h` high, `w` wide, leaning by `lean` and heading `a`; `bend`: how far its tip has dropped. */
function growth() {
    const P = [], N = [], C = [], U = [], c = new THREE.Color(), d = new THREE.Color(), pale = new THREE.Color(0xd8e68a), v = new THREE.Vector3(), n = new THREE.Vector3(), rows = [];
    return {
        leaf(x, y, z, h, w, a, { lean = 0, bend = 0, twist = 0, steps = 4, kind = 'ribbon', color = GREENS[0], give = 0.1, own = 0, tip = 0.3, fold = 0.25, dark = 0.5 } = {}) {
            const sa = Math.sin(a), ca = Math.cos(a), cols = w > 14 && level().cut > 0.6 ? 2 : 1; c.set(color); rows.length = 0;
            let out = 0, up = 0; for (let j = 0; j <= steps; j++) {
                const u = j / steps, dir = lean + bend * u, wide = kind === 'ribbon' ? w * Math.min(1, 0.5 + u * 3) * Math.min(1, (1 - u) * 5 + 0.1) : w * Math.sin(Math.PI * (0.05 + 0.92 * u)) ** 0.75, b = a + twist * u, side = [Math.cos(b), -Math.sin(b)];
                n.set(sa * Math.cos(dir), -Math.sin(dir), ca * Math.cos(dir)); d.copy(c).multiplyScalar(dark + (1.12 - dark) * u).lerp(pale, tip * u * u); const g = Math.round((1 - Math.min(1, (own + give * (h * u) ** 1.2 * 0.1) / FULL)) * 255) / 255;
                rows.push([x + sa * out, y + up, z + ca * out, wide / 2, side, n.toArray(), d.toArray(), g, u]); out += Math.sin(dir) * h / steps; up += Math.cos(dir) * h / steps;
            }
            const corner = (r, q) => { const [px, py, pz, k, s, m, col, g, u] = r, f = Math.abs(q) * k * fold; P.push(px + s[0] * k * q - m[0] * f, F + py - m[1] * f, pz + s[1] * k * q - m[2] * f); v.set(m[0] - s[0] * q * fold, m[1] + 0.55, m[2] - s[1] * q * fold).normalize(); N.push(v.x, v.y, v.z); C.push(...col, g); U.push((KINDS[kind] + 0.5 + q * 0.47) / 3, u * 0.98 + 0.01); };
            for (let j = 0; j < steps; j++) for (let i = 0; i < cols; i++) { const q0 = i / cols * 2 - 1, q1 = (i + 1) / cols * 2 - 1, A = rows[j], B = rows[j + 1]; corner(A, q0); corner(A, q1); corner(B, q1); corner(A, q0); corner(B, q1); corner(B, q0); }
        },
        /** One mesh of them all from `from` on. */
        mesh(material) { const g = new THREE.BufferGeometry(); for (const [name, data, size] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size)); const alpha = C.filter((_, i) => i % 4 === 3); g.setAttribute('color', new THREE.Float32BufferAttribute(C.filter((_, i) => i % 4 < 3), 3)); slim(g); const col = g.attributes.color.array; alpha.forEach((k, i) => { col[i * 4 + 3] = Math.round(k * 255); }); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.userData.noHit = true; return m; },
        get size() { return P.length; },
    };
}

export function plants(places = []) {
    const { many, cut } = level(), west = growth(), east = growth(), top = growth(), r = stream(21), on = x => (x < 0 ? west : east), steps = n => Math.max(2, Math.round(n * cut)); beds.length = 0;
    const ribbons = (x, z, n, h) => { beds.push([x, z, 70, 0.5]); const count = Math.round(n * (0.5 + 1.1 * many)); for (let i = 0; i < count; i++) { const px = x + r(-38, 38), pz = Math.min(Z - 16, z + r(-22, 22)); on(x).leaf(px, FLOOR(px, pz) - 2, pz, h * r(0.5, 1.12), r(9, 15), r(0, TAU), { lean: r(-0.03, 0.05), bend: r(0.02, 0.34), twist: r(-2, 2), steps: steps(9), color: GREENS[Math.floor(r(0, 4))], give: 0.13 }); } };
    const broad = (x, z) => { beds.push([x, z, 84, 0.6]); const n = Math.round(8 + 12 * many); for (let i = 0; i < n; i++) { const a = i * 2.4 + r(0, 0.5), h = r(46, 128), o = r(0.14, 0.5), y = FLOOR(x, z); on(x).leaf(x, y, z, h, 3.4, a, { lean: o * 0.5, bend: o * 0.9, steps: steps(4), color: 0x6c8a3a, give: 0.1, tip: 0 }); // its stalk, and the blade where that ends
        let ox = 0, oy = 0; for (let k = 0; k < 4; k++) { const d = o * 0.5 + o * 0.9 * k / 4; ox += Math.sin(d) * h / 4; oy += Math.cos(d) * h / 4; } on(x).leaf(x + Math.sin(a) * ox, y + oy - 1, z + Math.cos(a) * ox, r(56, 84), r(28, 40), a, { lean: 0.6 + o * 0.5, bend: r(0.7, 1.2), steps: steps(7), kind: 'broad', color: GREENS[i % 4], give: 0.05, own: 0.1 * h ** 1.2 * 0.1, tip: 0.16 }); } };
    const ruby = (x, z) => { beds.push([x, z, 60, 0.5]); for (let s = 0; s < 3 + 3 * many; s++) { const cx = x + r(-30, 30), cz = z + r(-24, 24), h = r(120, 270), lean = r(0, TAU), y0 = FLOOR(cx, cz), gap = 9 + 7 * (1 - many); on(x).leaf(cx, y0, cz, h, 4, lean, { bend: 0.06, steps: steps(6), color: 0xa05a4a, give: 0.1, tip: 0 }); for (let y = 12; y < h; y += gap) { const u = y / h, q = 0.03 * u * y; for (let k = 0; k < 4; k++) on(x).leaf(cx + Math.sin(lean) * q, y0 + y, cz + Math.cos(lean) * q, 36 * (1.15 - 0.6 * u), 16 * (1.1 - 0.35 * u), k * TAU / 4 + y * 0.7, { lean: 1.05 - 0.6 * u, bend: 0.7, steps: steps(3), kind: 'red', color: [0xb8485a, 0xd8643a, 0xc83a58, 0xe8824a][(s + k + Math.floor(u * 3)) % 4], give: 0.02, own: 0.1 * y ** 1.2 * 0.1, tip: 0.1, dark: 0.7 }); } } };
    for (let x = -780; x <= 790; x += 74) if (!taken(x, 400) && Math.abs(x - 610) > 90) ribbons(x + r(-16, 16), 420, 7, r(240, 470));
    for (const [x, z, n, h] of [[-760, -230, 9, 360], [-770, 60, 9, 420], [785, -380, 9, 380], [780, 60, 8, 420], [-240, -410, 8, 200], [320, -425, 6, 160]]) ribbons(x, z, n, h);
    for (const [x, z] of [[-720, -360], [260, 330], [640, 110], [-140, 330], [360, -390]]) if (!taken(x, z)) broad(x, z);
    for (const [x, z] of [[-90, 395], [770, -190], [-300, 390], [380, 400], [-690, 260]]) if (!taken(x, z)) ruby(x, z);
    // A lawn in patches, thickest at the back
    for (let i = 0; i < 60 + 340 * many; i++) { const x = r(-X + 20, X - 20), z = r(0, 1) > 0.34 ? r(200, 430) : r(-440, 200); if (taken(x, z)) continue; if (i % 3 === 0) beds.push([x, z, 26, 0.3]); for (let k = 0; k < 2 + 3 * many; k++) { const px = x + r(-9, 9), pz = z + r(-9, 9); on(x).leaf(px, FLOOR(px, pz) - 1, pz, r(14, 36), r(2.6, 4.6), r(0, TAU), { lean: r(0, 0.24), bend: r(0.2, 0.9), steps: 2, color: GREENS[(i + k) % 4], give: 0.3 }); } }
    // Moss: tufts that stand away from what they grow on
    for (const [x, y, z, nx, ny, nz, s] of places) for (let k = 0; k < 5 + 11 * many; k++) { const a = r(0, TAU), o = r(0, 1) ** 0.6 * s, tx = Math.cos(a) * o, tz = Math.sin(a) * o, flat = Math.hypot(nx, nz), head = flat > 0.2 ? Math.atan2(nx, nz) + r(-0.8, 0.8) : r(0, TAU); on(x).leaf(x + tx * (1 - Math.abs(nx)), y + tz * flat * 0.8 - 1, z + (flat > 0.2 ? tx * Math.abs(nx) : tz), s * r(0.5, 1), s * r(0.22, 0.36), head, { lean: Math.acos(Math.max(-1, Math.min(1, ny))) * 0.85 + r(-0.3, 0.3), bend: r(0.2, 0.9), steps: 2, kind: k % 3 ? 'ribbon' : 'broad', color: MOSSES[k % 3], give: 0.16, dark: 0.45 }); }
    // Duckweed, where the stream from the filter does not reach, each leaf with a root
    for (let i = 0; i < 40 + 200 * many; i++) { const k = i % 4, [cx, cz] = [[-640, 300], [-120, 380], [300, -330], [-700, -300]][k], a = r(0, TAU), q = r(0, 1) ** 0.7 * [150, 130, 120, 110][k], x = Math.max(-X + 12, Math.min(X - 12, cx + Math.sin(a) * q * 1.5)), z = Math.max(-Z + 10, Math.min(Z - 10, cz + Math.cos(a) * q)), t = r(0, TAU); for (const s of [0, 2.1, 4.2]) top.leaf(x, AQUA.water + 0.8, z, r(7, 12), r(7, 10), t + s, { lean: 1.5, steps: 2, kind: 'broad', color: GREENS[i % 4], tip: 0.1, dark: 0.8, give: 0 }); if (i % 2) top.leaf(x, AQUA.water, z, r(20, 62), 1.6, t, { lean: 3.0, bend: 0.2, steps: 3, color: 0xb8c8a0, give: 0 }); }
    const look = ware('leaf', { sway: SWAY, emissive: 0x0c1606, roughness: 0.5 }), drift = ware('leaf', { sway: FLOAT, emissive: 0x0c1606 });
    return [west, east].map(q => q.mesh(look)).concat(top.mesh(drift));
}
