/**
 * What moves in the plush clinic. Models only, origins on the ground with +z ahead unless said otherwise; clinicPlay.js and
 * clinicFever.js say what they do.
 *
 *   ambulanceModel   Pola the ambulance: { root, body, wheels, beacons, doors(k) }
 *   plushPatient(i)  one of four sneezing plushies (teddy, bunny, giraffe, doll): { root, body, head, eyes, scarf }
 *   aidStation(kind) an aid station: { root, head, bar, scarf, muzzle, level(n), charge(k, color), pose(kick, t) }; TINT: their colours
 *   barrier()        what closes a road: { root, arm }
 *   germModel(kind)  a cold bug: { root, body, legs, shell, lift, r }
 *   baronFever()     the boss, a hot-water bottle in a jumper with a thermometer on his belly:
 *                    { root, body, head, eyes, brows, mouth, arms, legs, mercury, iceCap, shawl, quilt }
 *   stationProp(id)  what stands beside each care pad ('ice' | 'ecg' | 'tea' | 'quilt' | 'heart') · supplyTin()  from the pharmacy
 *   TAG_ICONS, plasterCoin   the pictures on the price tags (toybox/turretShop.js)
 *
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { canvasTexture, cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2;
const WHITE = 0xf7f5ef, CREAM = 0xe4e0d6, RED = 0xd8322a, DEEP_RED = 0xb82620, BLUE = 0x3a82f0, SKY = 0x9fd0de;
const DARK = 0x2a2e35, RUBBER = 0x26282b, STEEL = 0xb9c2cc;

const smooth = (key, build, { emissive = 0, ...look } = {}) => {
    const m = model(`clinic.${key}`, build);
    m.material.emissive.setHex(emissive);
    Object.assign(m.material, { flatShading: false, roughness: 0.56, metalness: 0.04, side: THREE.DoubleSide, ...look });
    m.userData.noHit = true;
    return m;
};
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);

const wheel = (r, w) => smooth('wheel', () => [
    p(new THREE.TorusGeometry(r - w * 0.42, w * 0.48, 12, 26), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }),
    p(cyl(r * 0.62, r * 0.62, w * 0.68, 20), WHITE, 0, 0, 0, { rz: Math.PI / 2 }),
    p(cyl(r * 0.25, r * 0.25, w * 0.84, 14), RED, 0, 0, 0, { rz: Math.PI / 2 }),
    ...Array.from({ length: 14 }, (_, k) => {
        const a = (k / 14) * TAU;
        return p(cushion(w * 0.94, r * 0.14, r * 0.1, 0.5), 0x16181c, 0, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, { rx: a });
    }),
], { roughness: 0.84 });

// --- Pola the Ambulance -------------------------------------------------------------------------------------------------------------
export function ambulanceModel() {
    const root = new THREE.Group(), body = group(root);
    body.add(smooth('pola.body', () => [
        // Chassis & bumpers
        p(cushion(30, 7, 74, 2.4), DARK, 0, 12.5, -1),
        p(cushion(34, 5, 5.5, 2), STEEL, 0, 12, 36.5),
        p(cushion(34, 5, 5.5, 2), STEEL, 0, 12, -38.5),
        // Rounded friendly ambulance van box (white body, red medical stripe & crosses)
        p(cushion(33, 28, 48, 4.4, 0.5), WHITE, 0, 31, -10),
        p(cushion(32, 16, 26, 4.8, 0.5), WHITE, 0, 24, 22),
        p(cushion(30, 15, 22, 4.4, 0.4), WHITE, 0, 37, 19),
        p(cushion(32, 4, 68, 1.8), CREAM, 0, 47.5, -4),
        // Windscreen & cab windows
        p(cushion(26, 10.5, 4, 2), SKY, 0, 38.5, 29.2, { rx: -0.18 }),
        p(cushion(31, 9, 13, 2), SKY, 0, 38.5, 19.5),
        // Friendly grille & smiling headlights
        p(cushion(16, 5.2, 2, 1.4), DARK, 0, 22, 34.4),
        ...[-5, -1.7, 1.7, 5].map(x => p(cushion(1.2, 4, 2.2, 0.4), STEEL, x, 22, 34.8)),
        p(tube([[-7.5, 18.6, 35.2], [0, 17.2, 35.8], [7.5, 18.6, 35.2]], 0.85, 10, 6), RED),
        // Side red stripes, wheel arches & crisp red crosses on both sides + roof!
        ...[-1, 1].flatMap(s => [
            p(cyl(3.8, 3.8, 2.2, 18), 0xfff8d8, s * 11.4, 25, 34.2, { rx: Math.PI / 2 }),
            p(new THREE.TorusGeometry(4, 0.8, 8, 18), STEEL, s * 11.4, 25, 35),
            p(ball(1.5, 10), DARK, s * 10.8, 25, 35.5, { sz: 0.4 }),
            p(cushion(3, 6.5, 1.8, 0.7), DARK, s * 19, 37, 27),
            p(cushion(4.6, 1, 1, 0.4), DARK, s * 17, 39, 27),
            p(cushion(7.5, 5, 17, 2.2), DEEP_RED, s * 14.5, 19.5, 21),
            p(cushion(7.5, 5, 17, 2.2), DEEP_RED, s * 14.5, 19.5, -22),
            p(cushion(1.4, 4.4, 68, 0.6), RED, s * 16.4, 23.5, -2),
            // Side red cross
            p(cushion(1.4, 11, 3.6, 0.5), RED, s * 16.5, 35, -16),
            p(cushion(1.4, 3.6, 11, 0.5), RED, s * 16.5, 35, -16),
        ]),
        // Roof red cross & lightbar base
        p(cushion(4, 1.4, 14, 0.5), RED, 0, 50.1, -12),
        p(cushion(14, 1.4, 4, 0.5), RED, 0, 50.1, -12),
        p(cushion(22, 3.6, 7.5, 1.4), STEEL, 0, 51, 18),
        p(cushion(6, 4.2, 6.5, 1.4), WHITE, 0, 52.5, 18),
        // Tail lights
        ...[-11, 11].map(x => p(cushion(5.5, 3.8, 1.8, 0.7), 0xff5a48, x, 20, -35.5)),
    ], { metalness: 0.06, roughness: 0.38 }));

    // Flashing blue/red roof beacons (keep tall height to y = 57.5 so Garage Box3 cleanly contains roof extras!)
    const beacons = [-1, 1].map((s, i) => {
        const col = i === 0 ? BLUE : RED;
        const m = hung(body, smooth(`pola.beacon${i}`, () => [
            p(cyl(3.2, 3.4, 5.2, 16), col, 0, 2.2),
            p(ball(3.2, 14), col, 0, 4.8, 0, { sy: 0.65 }),
        ], { emissive: i === 0 ? 0x2468ff : 0xff2820, roughness: 0.25 }), s * 8.5, 51.2, 18);
        m.castShadow = false;
        return m;
    });

    // Rear ambulance doors that swing open on patient load/unload
    const leftDoor = group(body, -14.5, 31, -34.2), rightDoor = group(body, 14.5, 31, -34.2);
    leftDoor.add(smooth('pola.doorL', () => [
        p(cushion(13.6, 22, 2.4, 0.9), CREAM, 6.8, 0, 0),
        p(cushion(9, 7, 2.8, 0.7), SKY, 6.8, 4.5, -0.2),
        p(cushion(13, 3.8, 2.7, 0.5), RED, 6.8, -6.5, -0.1),
    ]));
    rightDoor.add(smooth('pola.doorR', () => [
        p(cushion(13.6, 22, 2.4, 0.9), CREAM, -6.8, 0, 0),
        p(cushion(9, 7, 2.8, 0.7), SKY, -6.8, 4.5, -0.2),
        p(cushion(13, 3.8, 2.7, 0.5), RED, -6.8, -6.5, -0.1),
    ]));

    return {
        root, body, beacons,
        wheels: [[-14.2, 21], [14.2, 21], [-14.2, -22], [14.2, -22]].map(([x, z]) => Object.assign(hung(root, wheel(11, 8.2), x, 11, z), { r: 11 })),
        doors(k) { leftDoor.rotation.y = -k * 1.45; rightDoor.rotation.y = k * 1.45; },
    };
}

// --- Wool -----------------------------------------------------------------------------------------------------------------------------
/** A pompom of wool: a ball whose surface is all short yarn ends, lighter at their tips. A part for `bake` with colours of its own. */
function pompom(r, color, { rough = 0.16, sy = 1, detail = 9, x = 0, y = 0, z = 0 } = {}) {
    const g = new THREE.IcosahedronGeometry(r, detail), a = g.attributes.position, m = g.attributes.normal, n = a.count, col = new Float32Array(n * 3), base = new THREE.Color(color), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
        const X = a.getX(i) / r, Y = a.getY(i) / r, Z = a.getZ(i) / r, h = Math.sin(X * 23 + Y * 11 + 2 * Math.sin(Z * 9)) * Math.sin(Z * 21 - Y * 13 + 2 * Math.sin(X * 8)) * 0.35 + Math.sin(X * 47 + Z * 39) * Math.sin(Y * 53) * 0.15 + 0.5, k = 1 + rough * (h - 0.45);
        a.setXYZ(i, x + X * r * k, y + Y * r * k * sy, z + Z * r * k); m.setXYZ(i, X, Y, Z); c.copy(base).multiplyScalar(0.5 + 0.85 * h); col.set([c.r, c.g, c.b], i * 3); // (true normals of a ball: soft, whatever the yarn does)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return { geo: g, color: null, t: {} };
}
const lathe = (pts, n = 24, from = 0, by = TAU) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n, from, by);
const ring = (R, r, n = 26) => new THREE.TorusGeometry(R, r, 8, n), FLAT = { rx: Math.PI / 2 };
/** A mesh with a painted texture, which the baked ones cannot have. */
const textures = new Map();
const painted = (key, w, h, paint, repeat) => { if (!textures.has(key)) { const t = canvasTexture(w, h, paint, repeat); t.userData.shared = true; textures.set(key, t); } return textures.get(key); };
const dressed = (geo, map, look = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; m.userData.noHit = true; return m; };

// --- Plush patients (Stage 1) ---------------------------------------------------------------------------------------------------------
const PLUSH_COLORS = [0xb67b45, 0xe8d8c8, 0xf2c24a, 0xf0c8a8], SCARF_COLORS = [0xd8322a, 0x4a78c8, 0x4aa684, 0xa070c8];
export function plushPatient(i = 0) {
    const k = i % 4, fur = PLUSH_COLORS[k], scarf = SCARF_COLORS[k], pale = new THREE.Color(fur).lerp(new THREE.Color(0xffffff), 0.45).getHex(), dark = new THREE.Color(fur).multiplyScalar(0.6).getHex();
    const root = new THREE.Group(), body = group(root, 0, 14, 0), doll = k === 3, dress = doll ? 0xe5849c : fur;
    body.add(smooth(`plush.body${k}`, () => [
        doll ? p(lathe([[0, 12], [6, 11], [8, 4], [15, -9], [16, -11], [0, -11]], 26), dress) : p(ball(10.5, 20), fur, 0, 0, 0, { sy: 1.12 }),
        ...(doll ? Array.from({ length: 12 }, (_, j) => p(ball(2.6, 10), WHITE, Math.sin(j * TAU / 12) * 15, -10.4, Math.cos(j * TAU / 12) * 15)) : [p(ball(7.4, 18), pale, 0, -0.6, 5.2), p(tube([[0, 7, 11], [0, 0, 12.9], [0, -7, 11]], 0.35, 10, 5), dark)]),
        ...[-1, 1].flatMap(s => [
            p(ball(4.2, 14), doll ? fur : fur, s * 10.4, 2, 3, { sy: 1.7, rz: s * 0.6 }), p(ball(4.8, 14), doll ? 0xf6f0e4 : fur, s * 7.2, -9.4, 8, { sz: 1.6 }), p(ball(3.2, 12), doll ? 0xb83a4a : pale, s * 7.2, -9, 14.6, { sz: 0.5 }),
        ]),
        ...(k === 2 ? [[4, 6, 7], [-6, 4, 6], [7, -2, 5], [-8, -4, 2], [2, 8, -8], [-3, -2, -10]].map(([x, y, z]) => p(ball(2.4, 10), 0xa8642c, x, y, z)) : []),
        ...(k === 1 ? [p(pompom(4.6, WHITE, { detail: 3 }).geo, null, 0, -5, -11)] : []),
        p(ring(7.4, 2.7), scarf, 0, 10, 0, FLAT), p(cushion(5, 13, 2.4, 1), scarf, 5, 3.6, 9.4, { rz: -0.2, rx: -0.15 }), ...[-1.6, 0, 1.6].map(x => p(cyl(0.4, 0.4, 3.4, 5), WHITE, 5.9 + x, -3.6, 10.2)), ...[2, 6].map(y => p(cushion(5.2, 1.4, 2.6, 0.6), WHITE, 5.1 + (5 - y) * 0.12, y, 9.7, { rz: -0.2 })),
    ], { roughness: 0.95 }));
    const head = group(body, 0, k === 2 ? 24 : 19, 0);
    head.add(smooth(`plush.head${k}`, () => [
        p(ball(9.4, 22), fur, 0, 0, 0, { sy: k === 2 ? 1.1 : 0.98 }), ...(doll ? [] : [p(ball(4.6, 16), pale, 0, -2, 7.4, { sz: 0.9 })]), p(ball(2.3, 12), 0xf0505a, 0, doll ? -1 : -0.2, doll ? 9.6 : 11), ...[-1, 1].map(s => p(ball(2.4, 12), 0xf4908c, s * 6, -2.4, 6.8, { sz: 0.35, ry: s * 0.6 })),
        ...[-1, 1].flatMap(s => k === 1 ? [p(ball(3.4, 14), fur, s * 4.5, 14, -1, { sy: 3, rz: -s * 0.2 }), p(ball(2, 12), 0xf2a6b2, s * 4.5, 14, 1, { sy: 2.7, rz: -s * 0.2 })]
            : k === 2 ? [p(cyl(0.9, 1.1, 7, 8), fur, s * 3.2, 12, 0), p(ball(2.1, 12), 0x7c4c24, s * 3.2, 15.8, 0), p(ball(2.6, 12), fur, s * 9, 7, -1, { sx: 1.7, sy: 0.7, rz: s * 0.4 })]
                : k === 3 ? [p(ball(5, 14), 0xb4502c, s * 10.4, -3, -1, { sy: 1.5 }), p(ring(2.6, 0.9, 14), 0xe5849c, s * 9.4, 3.4, 0, { ry: Math.PI / 2 })]
                    : [p(ball(4, 14), fur, s * 7, 7, 0), p(ball(2.4, 12), pale, s * 7, 7, 2.2)]),
        ...(doll ? [p(ball(10, 22), 0xb4502c, 0, 1.4, -1.4, { sy: 1 }), ...[-6, -2, 2, 6].map(x => p(ball(3, 12), 0xb4502c, x, 6.4, 6.2, { sy: 0.8 }))] : []),
        ...(k === 2 ? [p(cyl(5, 7, 12, 16), fur, 0, -9, -1)] : []),
    ], { roughness: 0.95 }));
    const eyes = [-1, 1].map(s => hung(head, smooth('plush.eye', () => [p(ball(1.7, 12), DARK, 0, 0, 0, { sz: 0.6 }), p(ball(0.5, 8), 0xffffff, 0.5, 0.6, 0.9)], { roughness: 0.15 }), s * 3.6, 2.2, 8.4));
    const thermo = hung(head, smooth('plush.thermo', () => [p(cyl(0.8, 0.8, 10, 10), 0xeef6fa, 0, 0, 0, { rz: 1.2 }), p(cyl(0.4, 0.4, 8, 8), RED, 0.4, 0, 0.5, { rz: 1.2 }), p(ball(1.2, 10), RED, 4.6, -1.7, 0)], { roughness: 0.2 }), 5.4, -3.4, 10.4);
    return { root, body, head, eyes, thermo };
}

// --- Aid stations (Stage 2) -----------------------------------------------------------------------------------------------------------
export const TINT = Object.freeze({ tea: 0xe8862e, mint: 0x35b48c, bell: 0x9a6fd8, plaster: 0xe0607c });
const WOOD = 0xd9b282, BRASS = 0xe2b04a;
/** What each looks like: the head, then what the second and the third level add to it. */
const HEADS = {
    tea: [() => [
        p(lathe([[0, 0], [9, 0], [15, 6], [17, 14], [13, 22], [7, 25], [0, 25]], 30), 0xf4ead6), p(ring(16.4, 1), 0xd8322a, 0, 12, 0, FLAT), ...Array.from({ length: 8 }, (_, i) => p(ball(2.3, 10), i % 2 ? 0xd8322a : 0x4a8a5a, Math.sin(i * TAU / 8) * 15.8, 17, Math.cos(i * TAU / 8) * 15.8, { sz: 0.6, sx: 0.6 })),
        p(lathe([[0, 25], [8, 25], [7, 28], [2, 30], [0, 30]], 22), 0xd8322a), p(ball(2.8, 12), BRASS, 0, 32, 0), p(tube([[0, 8, 13], [0, 11, 22], [0, 21, 26], [0, 23, 30]], 3, 16, 10), 0xf4ead6), p(tube([[0, 21, -12], [0, 22, -22], [0, 10, -24], [0, 7, -14]], 2.2, 18, 8), 0xf4ead6),
    ], () => [ // a knitted cosy
        p(lathe([[16.4, 4], [18.6, 8], [18.8, 14], [15, 21], [11, 24]], 30, 0.5, TAU - 1), 0x5f8fc4), ...Array.from({ length: 13 }, (_, i) => { const a = 0.55 + i * (TAU - 1.1) / 12; return p(tube([[Math.sin(a) * 17, 4, Math.cos(a) * 17], [Math.sin(a) * 19.4, 12, Math.cos(a) * 19.4], [Math.sin(a) * 11.6, 24, Math.cos(a) * 11.6]], 1.2, 8, 6), i % 3 ? 0x86aed8 : WHITE); }), p(pompom(4.4, WHITE, { detail: 3, y: 35 }).geo, null),
    ], () => [ // a tower of cups that keeps the next one warm
        ...[-1, 1].flatMap(s => [p(lathe([[0, 0], [6, 0], [8, 9], [7, 9], [5, 2], [0, 2]], 20), WHITE, s * 24, -3, 0), p(cyl(6.9, 6.9, 0.8, 20), 0xa4481c, s * 24, 4.6, 0), p(ring(3.2, 0.9, 14), WHITE, s * 32, 1.5, 0), p(cyl(10, 7, 1.6, 22), 0xd8322a, s * 24, -4, 0)]), p(lathe([[7, 0], [9, 8], [8.6, 8], [6.6, 1]], 10), BRASS, 0, 30, 0), ...Array.from({ length: 5 }, (_, i) => p(ball(1.6, 8), 0xff6a5a, Math.sin(i * TAU / 5) * 9, 38.6, Math.cos(i * TAU / 5) * 9)),
    ]],
    mint: [() => [
        p(lathe([[0, 0], [11, 0], [14, 16], [15.6, 17], [15.6, 21], [13, 21], [12, 18], [0, 18]], 28), 0xd07a4e), p(ring(12.7, 0.9), 0xf4ead6, 0, 8, 0, FLAT), p(cyl(12.4, 12.4, 1, 24), 0x4a3324, 0, 18.4, 0),
        ...leaves(11, 7, 20), p(lathe([[0, 0], [5, 0], [6, 7], [3, 9], [3, 12], [0, 12]], 18), 0xbfeee0, 0, 6, 15, { rx: 1.1 }), p(cyl(3.4, 2.4, 4, 14), WHITE, 0, 12, 26.6, { rx: 1.1 }),
    ], () => [...leaves(12, 9, 30), ...[-1, 1].map(s => p(cyl(1, 1, 24, 8), WOOD, s * 8, 28, -4, { rz: -s * 0.18 }))], () => [...leaves(9, 8, 40), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = 6 + i % 3 * 3; return p(pompom(2.7, 0xc9a4ec, { detail: 2 }).geo, null, Math.sin(a) * r, 45 + (i % 4) * 2.6, Math.cos(a) * r); })]],
    bell: [() => [
        ...[-1, 1].flatMap(s => [p(cyl(2.4, 2.9, 38, 12), WOOD, s * 18, 19, 0), p(ball(3.6, 12), 0x9a6fd8, s * 18, 40, 0)]), p(tube([[-18, 37, 0], [-10, 42, 0], [0, 43.6, 0], [10, 42, 0], [18, 37, 0]], 2.4, 20, 8), WOOD), p(cushion(9, 5, 8, 2), 0x9a6fd8, 0, 44, 0),
    ], () => [-1, 1].flatMap(s => [p(cyl(1.4, 1.4, 16, 8), WOOD, s * 25, 34, 0, { rz: Math.PI / 2 }), p(lathe([[0, 12], [2, 12], [4, 8], [5, 2], [7, 0], [5.6, 0], [0, 9]], 18), BRASS, s * 30, 19, 0), p(ball(1.7, 8), RED, s * 30, 18.6, 0), p(cyl(0.5, 0.5, 4, 6), WHITE, s * 30, 32, 0)]), () => [p(starShape(9, 3.4), 0xffd65a, 0, 56, -1.5), ...[-1, 1].map(s => p(starShape(5, 2.4), 0xffd65a, s * 18, 48, -1)), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => p(cushion(4, 1.4, 7, 0.6), [0xe06a5a, 0x5aa8d8, 0x6aba7a][i], s * 18, 8 + i * 9, 3.4)))]],
    plaster: [() => [
        p(cushion(26, 10, 34, 4), 0xf4ead6, 0, 5, 0), ...[-1, 1].flatMap(s => [p(cushion(3.4, 26, 22, 1.6), 0xe0607c, s * 13.4, 18, -4), p(cyl(3, 3, 4, 14), BRASS, s * 15.6, 22, -5, { rz: Math.PI / 2 })]), p(cyl(12.4, 12.4, 20, 30), 0xe8bc94, 0, 22, -5, { rz: Math.PI / 2 }), ...[-1, 1].flatMap(s => [11, 8.4, 5.8].map(r => p(ring(r, 0.6, 24), 0xb98660, s * 10.2, 22, -5, { ry: Math.PI / 2 }))), p(cyl(4, 4, 22, 16), WHITE, 0, 22, -5, { rz: Math.PI / 2 }),
        p(cushion(17, 1.6, 30, 0.8), 0xe8bc94, 0, 11.6, 14), p(cushion(12, 2, 9, 0.8), 0xfbf6ea, 0, 12, 20), p(cushion(24, 5, 4, 1), STEEL, 0, 13, 27), ...Array.from({ length: 8 }, (_, i) => p(cyl(0.1, 1.5, 3, 4), STEEL, -10.5 + i * 3, 16.6, 27)),
    ], () => [p(cyl(8.4, 8.4, 20, 26), 0xf2c4cc, 0, 41, -5, { rz: Math.PI / 2 }), p(cyl(3, 3, 26, 14), WHITE, 0, 41, -5, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cushion(3, 18, 9, 1.4), 0xe0607c, s * 13.4, 37, -5)), ...Array.from({ length: 6 }, (_, i) => p(ball(1.5, 8), RED, -7.5 + (i % 3) * 7.5, 43 + (i > 2 ? 4 : 0), 2 - (i > 2 ? 1.6 : 0), { sz: 0.5 }))],
    () => [...[-1, 1].flatMap(s => [p(ring(5, 1.4, 18), RED, s * 6, 60, -6), p(cushion(3, 24, 1.6, 0.7), STEEL, -s * 2.4, 46 + 1, -13, { rz: s * 0.16 })]), p(ball(1.8, 10), BRASS, 0, 50, -11.6), p(lathe([[0, 0], [8, 0], [9, 5], [4, 7], [0, 7]], 20), WHITE, 0, 49, -5), p(cushion(6, 1.8, 1, 0.3), RED, 0, 53, 3.6), p(cushion(1.8, 6, 1, 0.3), RED, 0, 53, 3.6)]],
};
function leaves(n, len, y) {
    return Array.from({ length: n }, (_, i) => { const a = i * 2.4, tilt = 0.35 + (i % 4) * 0.24, r = 3 + (i % 5) * 1.6; return p(ball(len, 10), [0x3f9a5a, 0x58b878, 0x2f7f4a, 0x7ccf92][i % 4], Math.sin(a) * (r + len * tilt), y + (i % 3) * 3, Math.cos(a) * (r + len * tilt), { sx: 0.5, sy: 0.13, ry: a, rx: -0.3 - tilt * 0.4, order: 'YXZ' }); });
}
function starShape(r, depth) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, q = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 2 }); }
/** Its foot is a cotton reel in the station's colour: one at the first level, a taller one at the next. */
const foot = kind => [p(cyl(20, 20, 4, 32), WOOD, 0, 2), p(cyl(13, 13, 14, 28), TINT[kind], 0, 11), ...Array.from({ length: 6 }, (_, i) => p(ring(13.1, 1.1), new THREE.Color(TINT[kind]).multiplyScalar(i % 2 ? 1.16 : 0.86), 0, 5.6 + i * 2.2, 0, FLAT)), p(cyl(18, 18, 4, 32), WOOD, 0, 20), p(ring(15, 0.7), 0xb98650, 0, 22, 0, FLAT)];

export function aidStation(kind) {
    const root = new THREE.Group(), base = hung(root, smooth(`tower.foot.${kind}`, () => foot(kind), { roughness: 0.7 })), head = group(root, 0, 22, 0);
    const parts = HEADS[kind].map((build, i) => { const g = group(head); g.add(smooth(`tower.${kind}.${i}`, build, { roughness: kind === 'tea' || kind === 'plaster' ? 0.4 : 0.7 })); g.visible = !i; return g; });
    let swing = null;
    if (kind === 'bell') { swing = group(head, 0, 41, 0); swing.add(smooth('tower.bell.cup', () => [p(lathe([[0, 0], [3, 0], [6, -3], [8.4, -14], [13, -25], [15.4, -27], [15.4, -29], [12.6, -28], [0, -6]], 32), BRASS), p(ring(12.4, 0.8), 0xc89030, 0, -23, 0, FLAT), p(cyl(0.8, 0.8, 22, 8), DARK, 0, -17), p(ball(3.6, 14), RED, 0, -29, 0)], { metalness: 0.45, roughness: 0.24 })); }
    // What is left in it: a ring on the floor that gets shorter
    const bar = new THREE.Mesh(new THREE.RingGeometry(23.5, 27.5, 48, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x56f0a0, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5 })); bar.position.y = 3.2; bar.userData.noHit = true; bar.renderOrder = 3; root.add(bar);
    const scarf = hung(root, smooth('tower.scarf', () => [p(ring(16, 4), 0x6a86a8, 0, 0, 0, FLAT), p(cushion(8, 20, 4, 2), 0x6a86a8, 8, -9, 16, { rz: -0.15 }), ...[0, 1, 2].map(i => p(cushion(8.4, 2.4, 4.4, 1), WHITE, 8 + i * 0.7, -5 - i * 5, 16.2, { rz: -0.15 }))], { roughness: 0.95 }), 0, 28, 0); scarf.visible = false;
    return {
        root, head, base, bar, scarf, muzzle: { tea: [0, 45, 30], mint: [0, 36, 28], bell: [0, 40, 0], plaster: [0, 36, 28] }[kind],
        level(n) { parts.forEach((g, i) => { g.visible = i < n; }); base.scale.y = 1 + 0.32 * (n - 1); head.position.y = 22 * base.scale.y; },
        charge(k, color) { bar.geometry.setDrawRange(0, 6 * Math.max(2, Math.round(48 * k))); bar.material.color.setHex(color); },
        /** `kick`: 1 at the moment it works, 0 at rest. */
        pose(kick, t) { if (swing) swing.rotation.x = Math.sin(kick * 9) * 0.6 * kick; else head.rotation.x = kind === 'tea' ? 0.34 * kick : kind === 'plaster' ? -0.12 * kick : 0; if (kind === 'mint') parts.forEach((g, i) => { g.scale.setScalar(1 + 0.06 * kick); g.rotation.z = 0.03 * Math.sin(t * 0.05 + i); }); },
    };
}

/** A plaster on a price tag: what is paid with. */
export function plasterCoin(c, m) { c.save(); c.translate(m - 58, 178); c.rotate(-0.5); c.fillStyle = '#d99a6c'; c.beginPath(); c.roundRect(-32, -13, 64, 26, 13); c.fill(); c.fillStyle = '#f8ead2'; c.fillRect(-12, -13, 24, 26); c.fillStyle = '#a8683c'; for (const x of [-24, 22]) for (const y of [-5, 5]) { c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); } c.restore(); }
export const TAG_ICONS = {
    tea(c, m) { c.beginPath(); c.ellipse(m - 4, 96, 40, 34, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(m - 4, 60, 20, 8, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(m - 4, 48, 7, 0, TAU); c.fill(); c.lineWidth = 12; c.beginPath(); c.moveTo(m + 26, 102); c.quadraticCurveTo(m + 54, 96, m + 60, 66); c.stroke(); c.lineWidth = 9; c.beginPath(); c.arc(m - 44, 92, 19, 1, 5.2); c.stroke(); },
    mint(c, m) { for (const [x, y, r] of [[-26, 92, -0.7], [26, 92, 0.7], [0, 70, 0]]) { c.save(); c.translate(m + x, y); c.rotate(r); c.beginPath(); c.moveTo(0, 38); c.quadraticCurveTo(-32, 4, 0, -34); c.quadraticCurveTo(32, 4, 0, 38); c.fill(); c.strokeStyle = '#fbf3df'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 30); c.lineTo(0, -20); c.stroke(); c.restore(); } },
    bell(c, m) { c.beginPath(); c.moveTo(m - 46, 118); c.quadraticCurveTo(m - 28, 100, m - 28, 74); c.quadraticCurveTo(m - 26, 42, m, 42); c.quadraticCurveTo(m + 26, 42, m + 28, 74); c.quadraticCurveTo(m + 28, 100, m + 46, 118); c.fill(); c.beginPath(); c.arc(m, 124, 11, 0, TAU); c.fill(); c.beginPath(); c.arc(m, 38, 8, 0, TAU); c.fill(); },
    plaster(c, m) { c.save(); c.translate(m, 86); c.rotate(-0.6); c.beginPath(); c.roundRect(-58, -21, 116, 42, 21); c.fill(); c.fillStyle = '#fbf3df'; c.fillRect(-21, -21, 42, 42); for (const x of [-44, -32, 32, 44]) for (const y of [-8, 8]) { c.beginPath(); c.arc(x, y, 3.4, 0, TAU); c.fill(); } c.restore(); },
};

// --- Gates ----------------------------------------------------------------------------------------------------------------------------
/** A barrier across a road: a wooden peg and a striped pencil as its arm, which reaches along +x. `arm.rotation.z` lifts it. */
export function barrier() {
    const root = new THREE.Group(); root.add(smooth('gate.post', () => [p(cyl(12, 14, 5, 24), WOOD, 0, 2.5), p(cushion(13, 40, 13, 3), 0xd23c30, 0, 24, 0), p(cushion(14, 4, 14, 1.5), WHITE, 0, 40, 0), p(ball(5, 14), BRASS, 0, 47, 0), p(cyl(4, 4, 18, 14), BRASS, 0, 30, 0, FLAT)], { roughness: 0.5 }));
    const arm = group(root, 0, 30, 0); arm.add(smooth('gate.arm', () => [...Array.from({ length: 6 }, (_, i) => p(cyl(4, 4, 11.4, 6), i % 2 ? WHITE : 0xd23c30, 9 + i * 11.4, 0, 9, { rz: Math.PI / 2 })), p(cyl(0.6, 4, 9, 6), WOOD, 76, 0, 9, { rz: -Math.PI / 2 }), p(ball(6, 14), 0xd23c30, -9, 0, 9), ...[20, 43].map(x => p(cushion(1.4, 13, 1, 0.4), STEEL, x, -8, 9))], { roughness: 0.45 }));
    return { root, arm };
}

// --- Cold germs (Stage 2) -----------------------------------------------------------------------------------------------------------------
/** Pompoms with felt feet and habits of their own; see GERMS in sim/clinic.js. Their feet are two groups that take turns. */
const eye = (x, y, z, r = 3.4, look = 0) => [p(ball(r, 14), 0xfffdf4, x, y, z, { sz: 0.6 }), p(ball(r * 0.5, 12), DARK, x + look, y - r * 0.05, z + r * 0.5, { sz: 0.5 }), p(ball(r * 0.17, 8), 0xffffff, x + look + r * 0.2, y + r * 0.22, z + r * 0.75)];
const lid = (x, y, z, r, color, tilt) => p(ball(r * 1.12, 14), color, x, y + r * 0.42, z - 0.2, { sz: 0.62, sy: 0.62, rz: tilt });
const knobs = (n, r, color, len, y = 0) => Array.from({ length: n }, (_, i) => { const h = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - h * h), a = i * 2.4; if (q * Math.cos(a) > 0.62 && h < 0.7) return []; const at = k => [Math.sin(a) * q * k, y + h * k, Math.cos(a) * q * k], [x, u, z] = at(r + len); return [p(tube([at(r * 0.8), at(r + len)], 1.1, 2, 6), color), p(ball(2.5, 10), color, x, u, z)]; }).flat();
const BUGS = {
    sneezer: { r: 14, foot: 0x5a3f8c, build: () => [pompom(14, 0x8f6ccc), ...knobs(12, 13, 0xc6a4f0, 5), ...eye(-5.4, 4, 11.6, 4), ...eye(5.4, 4, 11.6, 4), lid(-5.4, 4, 11.6, 4, 0x7b58b8, 0.3), lid(5.4, 4, 11.6, 4, 0x7b58b8, -0.3), p(ball(4, 14), 0xf0525a, 0, -1.6, 14.4), p(tube([[-4, -7.6, 12.4], [0, -6.4, 13.4], [4, -7.6, 12.4]], 0.9, 8, 6), 0x3a2458)] },
    sniffle: { r: 10, foot: 0xe8b24a, build: () => [pompom(10, 0x5aa8dc), p(lathe([[0, 12], [2, 8], [6, 2], [7, -2]], 16), 0x5aa8dc, 0, 9, -2, { rx: -0.5 }), ...eye(-3.8, 3, 8.2, 3.4, 0.4), ...eye(3.8, 3, 8.2, 3.4, -0.4), p(ball(2.6, 12), 0xf0787a, 0, -1.4, 10.2), p(ball(2, 12), 0xbfeaff, 1.4, -5, 10.6, { sy: 1.7 }), p(tube([[-3, -5.4, 8.6], [0, -6.4, 9.2], [2.4, -5.6, 8.8]], 0.7, 8, 6), 0x1c4666)] },
    bubble: { r: 12, foot: 0x3f8a5a, build: () => [pompom(12, 0x72c07a), ...knobs(8, 11, 0xc4ecb0, 3), ...eye(-4.6, 3.4, 10, 4), ...eye(4.6, 3.4, 10, 4), p(ball(2.4, 12), 0xf0787a, 0, -1.6, 12.2), p(ball(2.2, 12), 0x24482c, 0, -6.4, 10.4, { sz: 0.5 })] },
    cougher: { r: 14, foot: 0x3c4a62, build: () => [pompom(14, 0x7a94a4), ...eye(-5, 5.4, 11.6, 3.8), ...eye(5, 5.4, 11.6, 3.8), lid(-5, 5.4, 11.6, 3.8, 0x647e8e, -0.35), lid(5, 5.4, 11.6, 3.8, 0x647e8e, 0.35), p(ball(3, 12), 0xe85a5a, 0, 1.4, 14), p(ball(4.6, 16), 0x3a1c28, 0, -5.4, 12, { sz: 0.45 }), p(ball(2.8, 12), 0xe0707c, 0, -7, 13, { sz: 0.4, sy: 0.6 }), p(ring(13.4, 3.4), 0xd8a03a, 0, -9.4, 0, { rx: Math.PI / 2 + 0.1 }), p(cushion(7, 14, 3, 1.4), 0xd8a03a, 8, -13, 12, { rz: 0.2 }), ...[0, 1].map(i => p(cushion(7.4, 2, 3.4, 0.8), 0xb05a30, 8 - i, -11 - i * 4.4, 12.2, { rz: 0.2 }))] },
    fever: { r: 20, foot: 0x8c2f22, build: () => [pompom(20, 0xe8603c, { rough: 0.2 }), ...knobs(16, 19, 0xffb45a, 5), ...eye(-7, 5, 16.4, 5), ...eye(7, 5, 16.4, 5), lid(-7, 5, 16.4, 5, 0xc84a2c, 0.15), lid(7, 5, 16.4, 5, 0xc84a2c, -0.15), p(ball(4.2, 14), 0xff8a70, 0, -1, 20.4), ...[-1, 1].map(s => p(ball(4, 12), 0xff9c84, s * 12, -3, 14.6, { sz: 0.4 })), p(cyl(1.2, 1.2, 18, 10), 0xf4fafc, 10, -7, 22, { rz: 1.25, ry: 0.5 }), p(cyl(0.6, 0.6, 14, 8), RED, 10, -6.4, 22.4, { rz: 1.25, ry: 0.5 }), p(lathe([[0, 0], [9, 0], [12, 4], [8, 9], [3, 10], [3, 13], [0, 13]], 22), 0x7cc4ea, 0, 18, 0, { rz: 0.2 }), p(cyl(3.6, 3.6, 3, 14), WHITE, -2.8, 31, 0, { rz: 0.2 })] },
    flu: { r: 30, foot: 0x3a1430, build: () => [pompom(30, 0xa8304c, { rough: 0.18 }), ...knobs(24, 29, 0xe88a9c, 7), ...eye(-10, 7, 25, 7), ...eye(10, 7, 25, 7), lid(-10, 7, 25, 7, 0x84203a, -0.4), lid(10, 7, 25, 7, 0x84203a, 0.4), p(ball(6, 16), 0xf06a5a, 0, -1, 31), ...[-1, 1].map(s => p(tube([[s * 1, -7, 30], [s * 10, -10, 29], [s * 19, -5, 25], [s * 22, 1, 23]], 2.2, 16, 8), 0x3a1430)), p(tube([[-7, -15, 26], [0, -13, 28], [7, -15, 26]], 1.4, 8, 6), 0x3a1430),
        p(lathe([[15, 0], [17, 9], [16, 9], [14, 0]], 28), 0xf0c040, 0, 25, 0), ...Array.from({ length: 7 }, (_, i) => { const a = i * TAU / 7, x = Math.sin(a) * 16, z = Math.cos(a) * 16; return [p(cyl(0.3, 4.2, 11, 10), 0xf0c040, x, 38, z), p(ball(2.2, 10), i % 2 ? 0xe04a4a : 0x58b8e8, x, 44, z)]; }).flat(), p(lathe([[14, 26], [26, 12], [34, -14], [37, -30]], 26, Math.PI / 2 + 0.3, Math.PI - 0.6), 0x5a2458), ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 + 0.34 + i * (Math.PI - 0.68) / 8; return p(pompom(4.4, WHITE, { detail: 2 }).geo, null, Math.sin(a) * 37, -29, Math.cos(a) * 37); })] },
};
export function germModel(kind = 'sneezer') {
    const { r, foot: shoe, build } = BUGS[kind], root = new THREE.Group(), lift = r * 0.95 + 5, body = group(root, 0, lift, 0);
    body.add(smooth(`germ.${kind}`, build, { roughness: 0.86 }));
    const legs = [-1, 1].map(s => { const g = group(root, 0, r * 0.5 + 2, 0); g.add(smooth(`germ.foot.${kind}${s}`, () => [s, -s].map((q, i) => [p(cyl(r * 0.12, r * 0.12, r * 0.6, 8), shoe, q * r * 0.45, -r * 0.24, (i ? -1 : 1) * r * 0.36), p(ball(r * 0.27, 12), shoe, q * r * 0.45, -r * 0.5, (i ? -1 : 1) * r * 0.36 + r * 0.12, { sy: 0.62, sz: 1.5 })]).flat(), { roughness: 0.9 })); return g; });
    let shell = null; if (kind === 'bubble') { shell = new THREE.Mesh(ball(20, 26), new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.32, roughness: 0.02, metalness: 0.1, iridescence: 1, iridescenceIOR: 1.6, depthWrite: false })); shell.userData.noHit = true; body.add(shell); }
    return { root, body, legs, shell, lift, r };
}

// --- Baron Fever (Stage 3) --------------------------------------------------------------------------------------------------------------
const knit = (key, ground, yarn, motif) => painted(`knit.${key}`, 512, 512, (c, w, h) => {
    const n = 32, s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const col = motif(x, y) ? yarn : ground; for (const [k, tone] of [[-1, 0.92], [1, 1.06]]) { c.fillStyle = `#${new THREE.Color(col).multiplyScalar(tone).getHexString()}`; c.save(); c.translate((x + 0.5) * s + k * s * 0.23, (y + 0.5) * s); c.rotate(-k * 0.5); c.beginPath(); c.ellipse(0, 0, s * 0.25, s * 0.62, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = 'rgba(40,10,10,0.2)'; c.fillRect(x * s - 0.6, y * s, 1.3, s); }
}, [1, 1]);
const flake = (x, y) => { const u = Math.abs((x % 16) - 7.5), v = Math.abs((y % 16) - 7.5); return (u < 1 && v < 6) || (v < 1 && u < 6) || (Math.abs(u - v) < 1 && u < 5) || y % 16 === 15; };
const CORAL = 0xe2604c, WOOL = 0xb8303a;

export function baronFever() {
    const root = new THREE.Group(), body = group(root, 0, 22, 0);
    // The bottle in its knitted jumper; the rubber shows at the hem and the neck
    const jumper = cushion(66, 70, 40, 19, 3); hung(body, dressed(jumper, knit('jumper', WOOL, 0xf6ead2, flake)), 0, 34, 0);
    body.add(smooth('baron.torso', () => [
        p(cushion(60, 14, 36, 7), CORAL, 0, 2, 0), ...Array.from({ length: 17 }, (_, i) => p(cushion(3.4, 9, 40, 1.6), i % 2 ? 0x9c2630 : WOOL, -27.2 + i * 3.4, 6, 0)), p(lathe([[24, 60], [20, 68], [16, 72], [15, 78]], 30), WOOL), ...[0, 1, 2].map(i => p(ring(17.4 - i * 1.4, 2.6), i % 2 ? 0x9c2630 : WOOL, 0, 68 + i * 3.6, 0, FLAT)),
        p(cushion(19, 52, 6, 5), 0xf6f0e2, 0, 33, 20.4), p(cushion(12, 46, 4, 4), 0xdcebf2, 0, 33, 22.4), p(ball(8, 18), 0xe03a2c, 0, 11, 22.6, { sz: 0.6 }), ...Array.from({ length: 6 }, (_, k) => p(cushion(k % 2 ? 3 : 5, 1.1, 1.4, 0.3), DARK, 7, 21 + k * 6.4, 24.4)),
        ...[-1, 1].flatMap(s => [p(cushion(13, 14, 3, 1.4), 0x4a6ea8, s * 22, 16, 20.6), p(tube([[s * 16.6, 22, 22.4], [s * 16.6, 10, 22.4], [s * 27.4, 10, 22.4], [s * 27.4, 22, 22.4]], 0.5, 18, 5), 0xf6ead2)]), p(cushion(11, 13, 5, 2), 0xfdfcf6, 23, 25, 21, { rz: -0.2 }), // a hanky in his pocket
    ], { roughness: 0.8 }));
    const mercury = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 36, 16), new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0x9a180c, roughness: 0.2 })); mercury.position.set(0, 32, 24.6); mercury.userData.noHit = true; body.add(mercury);
    const head = group(body, 0, 88, 0);
    head.add(smooth('baron.head', () => [
        p(lathe([[0, -20], [13, -19], [24, -10], [26, 0], [23, 12], [14, 20], [9.6, 23], [9.6, 30], [12.6, 32], [12.6, 35], [0, 35]], 36), CORAL), ...[-1, 1].flatMap(s => [p(ball(6, 14), 0xf0402e, s * 16.6, -4, 17, { sz: 0.4, ry: s * 0.5 }), p(ball(6, 16), CORAL, s * 26, 0, 0, { sx: 0.5 })]), ...Array.from({ length: 11 }, (_, i) => p(tube([[Math.sin(i * TAU / 11) * 24.2, 9, Math.cos(i * TAU / 11) * 24.2], [Math.sin(i * TAU / 11) * 15.4, 19.4, Math.cos(i * TAU / 11) * 15.4]], 0.8, 4, 5), 0xc84a3a)),
        p(cyl(8, 8, 7, 8), 0x3a3f4a, 0, 38), p(ring(6, 2, 18), 0x3a3f4a, 0, 45, 0), p(ball(7, 18), 0xf0402e, 0, -2, 26.5), p(ball(1.8, 8), 0xffb4a4, 2, 1, 32.4),
    ], { roughness: 0.42 }));
    const eyes = [-1, 1].map(s => hung(head, smooth('baron.eye', () => [p(ball(6.4, 20), 0xfffdf6, 0, 0, 0, { sz: 0.55 }), p(ball(3.2, 14), 0x4a2a1c, 0, -0.6, 2.4, { sz: 0.5 }), p(ball(1.1, 10), 0xffffff, 1.2, 1.2, 3.6)], { roughness: 0.15 }), s * 9.4, 6, 21.6));
    const brows = [-1, 1].map(s => hung(head, smooth('baron.brow', () => [p(pompom(4, 0x6a2a20, { detail: 3 }).geo, null, 0, 0, 0, { sx: 1.7, sy: 0.62, sz: 0.6 })], { roughness: 0.95 }), s * 9.6, 14.5, 21));
    const mouth = hung(head, smooth('baron.mouth', () => [p(ball(7, 18), 0x5a1614, 0, 0, 0, { sz: 0.35 }), p(ball(4, 14), 0xe87878, 0, -3, 1, { sz: 0.35, sy: 0.6 })]), 0, -11.5, 21.6);
    const iceCap = hung(head, smooth('baron.iceCap', () => [p(lathe([[0, -3], [17, -3], [21, 2], [18, 9], [9, 13], [6, 14], [0, 14]], 28), 0x5fb4e0), p(cyl(7, 7, 5, 18), WHITE, 0, 16), ...Array.from({ length: 9 }, (_, i) => p(cushion(5, 5, 5, 1.2), 0xd4f2ff, Math.sin(i * 2.4) * 14, 7 + (i % 2) * 2, Math.cos(i * 2.4) * 14, { ry: i, rx: i * 0.7 })), ...Array.from({ length: 8 }, (_, i) => p(ball(1.7, 8), WHITE, Math.sin(i * TAU / 8) * 20, 2, Math.cos(i * TAU / 8) * 20))], { roughness: 0.3 }), 4, 22, 3); iceCap.rotation.z = -0.24; iceCap.visible = false;
    // The blanket he has about his shoulders, and the quilt he gets in the end
    const drape = (key, ground, line, r0, r1, y0, y1, from, by) => { const g = lathe(Array.from({ length: 9 }, (_, i) => [r0 + (r1 - r0) * Math.sin(i / 8 * 1.5), y0 + (y1 - y0) * i / 8]), 54, from, by), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = (y0 - y) / (y0 - y1), ang = Math.atan2(x, z), q = 1 + 0.07 * k * Math.sin(ang * 11); a.setXYZ(i, x * q * 1.08, y + 2 * Math.sin(ang * 7) * k, z * q * 0.82); } g.computeVertexNormals(); return dressed(g, painted(`drape.${key}`, 256, 256, (c, w) => { c.fillStyle = ground; c.fillRect(0, 0, w, w); c.globalAlpha = 0.5; c.fillStyle = line[0]; for (let i = 0; i < 4; i++) { c.fillRect(i * 64, 0, 26, w); c.fillRect(0, i * 64, w, 26); } c.globalAlpha = 0.9; c.fillStyle = line[1]; for (let i = 0; i < 4; i++) { c.fillRect(i * 64 + 42, 0, 4, w); c.fillRect(0, i * 64 + 42, w, 4); } }, [4, 1.4])); };
    const shawl = hung(body, drape('shawl', '#4a7a78', ['#2d5452', '#f0cf86'], 21, 50, 74, 12, 0.72, TAU - 1.44));
    const quilt = hung(body, drape('quilt', '#f0dcae', ['#d88a7c', '#5f86a8'], 24, 58, 72, -12, 0.3, TAU - 0.6)); quilt.visible = false;
    const legs = [-1, 1].map(s => { const g = group(root, s * 15, 22, 0); g.add(smooth('baron.leg', () => [p(cyl(7, 7, 18, 16), CORAL, 0, -9), ...[0, 1, 2].map(i => p(ring(7.4, 1.8, 20), i % 2 ? 0xf6ead2 : 0x4a6ea8, 0, -10 - i * 3, 0, FLAT)), p(cushion(18, 10, 28, 5), 0x5a7fb8, 0, -17, 5), p(cushion(19, 4, 29, 2), DARK, 0, -21, 5), p(pompom(4.4, WHITE, { detail: 3 }).geo, null, 0, -10.6, 15)], { roughness: 0.9 })); return g; });
    const arms = [-1, 1].map(s => { const g = group(body, s * 34, 54, 0); g.add(smooth(`baron.arm${s}`, () => [p(tube([[0, 2, 0], [s * 5, -10, 3], [s * 3, -22, 10]], 7.4, 14, 14), WOOL), ...[0, 1].map(i => p(ring(7.4, 2, 20), 0xf6ead2, s * 3.6, -19.4 - i * 2.4, 7.6 + i * 2.2, { rx: Math.PI / 2 + 0.6 })), p(ball(8.4, 18), 0xd8a03a, s * 3, -28, 14, { sy: 1.1 }), p(ball(3.6, 12), 0xd8a03a, -s * 4, -25, 18)], { roughness: 0.92 })); return g; });
    return { root, body, head, eyes, brows, mouth, arms, legs, mercury, iceCap, shawl, quilt };
}

// --- Beside the care pads (Stage 3) -----------------------------------------------------------------------------------------------------
export function stationProp(id) {
    const root = new THREE.Group(), stool = h => [p(cyl(21, 21, 4, 32), WOOD, 0, h - 2), ...[0, 1, 2].map(i => p(cyl(2.2, 1.7, h - 4, 10), 0xb98650, Math.sin(i * TAU / 3) * 14, (h - 4) / 2, Math.cos(i * TAU / 3) * 14))];
    const make = { // each stands on the floor, +z towards the pad
        ice: () => [...stool(20), p(lathe([[0, 0], [15, 0], [19, 6], [16, 14], [7, 19], [5, 22], [0, 22]], 30), 0x4f9fd4, 0, 20, 0), p(cyl(6, 6, 5, 20), WHITE, 0, 44, 0), ...Array.from({ length: 10 }, (_, i) => p(ball(1.6, 8), WHITE, Math.sin(i * TAU / 10) * 18.6, 26, Math.cos(i * TAU / 10) * 18.6)), ...[[14, 3, 12, 0.3], [20, 3, 5, 1], [-15, 3, 13, 0.7]].map(([x, y, z, r]) => p(cushion(7, 7, 7, 1.6), 0xd4f2ff, x, y + 0.6, z, { ry: r }))],
        ecg: () => [p(cushion(44, 34, 20, 5), 0xf4efe2, 0, 27, 0), p(cushion(30, 22, 3, 2.4), 0x10222e, -5, 29, 10), ...[-1, 1].map(s => p(cushion(6, 12, 16, 2), DARK, s * 15, 5, 0)), ...[0xe04a4a, 0xf0b840, 0x4ad69a].map((c, i) => p(cyl(2.6, 2.6, 3, 14), c, 15.6, 36 - i * 8, 10.6, FLAT)), p(tube([[-14, 46, 0], [0, 51, 0], [14, 46, 0]], 2, 12, 8), 0x8a98a4), p(tube([[22, 20, 4], [32, 8, 10], [28, 2, 24], [16, 2, 28]], 1.3, 24, 7), DARK), p(cyl(6, 6, 2, 18), WHITE, 14, 1.8, 29), p(cyl(3, 3, 2.6, 14), 0xe04a4a, 14, 1.9, 29)],
        tea: () => [...stool(16), p(lathe([[0, 0], [9, 0], [15, 6], [17, 14], [12, 22], [6, 25], [0, 25]], 30), 0xf0b440, 0, 16, 0), p(lathe([[0, 25], [8, 25], [6, 28], [0, 29]], 22), WHITE, 0, 16, 0), p(ball(2.6, 12), RED, 0, 47, 0), p(tube([[0, 24, 13], [0, 28, 22], [0, 38, 27]], 2.8, 14, 10), 0xf0b440), p(tube([[0, 37, -12], [0, 38, -22], [0, 26, -24], [0, 22, -14]], 2.2, 16, 8), WHITE), p(lathe([[0, 0], [7, 0], [9.6, 11], [8.4, 11], [6, 2], [0, 2]], 24), WHITE, 27, 1.6, 12), p(cyl(8.4, 8.4, 0.8, 22), 0xa4481c, 27, 11, 12), p(ring(3.6, 1, 14), WHITE, 37, 7, 12), p(cyl(13, 9, 1.8, 26), WHITE, 27, 1, 12)],
        quilt: () => [...[0xa88ad0, 0xf0d28e, 0x7fb89c, 0xd8848c].map((c, i) => [p(cushion(44 - i * 2, 9, 32 - i, 4, 1), c, (i % 2) * 1.6, 5 + i * 9, 0, { ry: 0.07 * (i % 3 - 1) }), p(cushion(45 - i * 2, 2, 3, 0.9), WHITE, (i % 2) * 1.6, 5 + i * 9, 15 - i * 0.5)]).flat(), p(cushion(34, 11, 24, 5, 3), WHITE, 0, 45, 0, { ry: 0.12 })],
        heart: () => { const s = new THREE.Shape(); s.moveTo(0, -15); s.bezierCurveTo(-28, 4, -17, 24, 0, 12); s.bezierCurveTo(17, 24, 28, 4, 0, -15); const g = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: true, bevelSize: 5, bevelThickness: 5, bevelSegments: 5, curveSegments: 20 }); return [p(g, 0xe8566e, 0, 24, -6, { rx: -0.2 }), ...Array.from({ length: 5 }, (_, i) => p(cushion(3.6, 0.8, 0.8, 0.3), WHITE, -8 + i * 4, 28 - Math.abs(i - 2) * 1.4, 6 + i % 2 * 0.1, { rz: 0.9 }))]; },
    }[id];
    root.add(smooth(`pad.${id}`, make, { roughness: id === 'quilt' || id === 'heart' ? 0.92 : 0.36 }));
    if (id === 'ecg') { const trace = new THREE.Mesh(tube([[-18, 29, 12.2], [-12, 29, 12.2], [-9, 36, 12.2], [-6, 21, 12.2], [-3, 31, 12.2], [0, 29, 12.2], [8, 29, 12.2]], 0.9, 40, 6), new THREE.MeshBasicMaterial({ color: 0x54ff98 })); trace.userData.noHit = true; root.add(trace); }
    return root;
}

/** Supplies from the pharmacy: a first-aid tin with its lid ajar. */
export function supplyTin() {
    const root = new THREE.Group(); root.add(smooth('supply.tin', () => [p(cushion(40, 22, 28, 5), 0xf6f0e2, 0, 12, 0), p(cushion(41, 3, 29, 1.4), 0x3f9a76, 0, 8, 0), p(cushion(41, 5, 29, 2), 0x3f9a76, 0, 27, -7, { rx: -0.5 }), p(cushion(12, 3.6, 1.6, 0.6), 0x3f9a76, 0, 15, 14.4), p(cushion(3.6, 12, 1.6, 0.6), 0x3f9a76, 0, 15, 14.4), p(cyl(7, 7, 20, 22), 0xf1e9d8, -8, 27, 4, { rz: Math.PI / 2 }), p(cushion(8, 3, 26, 1.4), 0xe8bc94, 8, 26, 5, { rx: -0.4, rz: 0.2 }), p(cyl(3, 3, 14, 14), 0xb8465a, 14, 28, 3)], { roughness: 0.6 })); return root;
}
