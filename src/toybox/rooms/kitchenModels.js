/**
 * The kitchen's moving pieces and its crew: kettle, window, hood cord, pots and what is in them, the pierogi and the
 * Mixer. Models only, about the origin with +z ahead; kitchenPlay.js says what they do.
 *
 *   kettle, sash(s), cord     the kettle; one sash of the window, hinged at the origin; the hood's pull cord (its knob at the origin)
 *   pot(i), lid(i), soup(i), flame, knob(i)     the pots on their burners: origins on the grate, the lid's on the pot's rim
 *   spill(i)                  what boils over: a puddle round the pot with a tongue down the stove's front, soup-coloured
 *   pierog                    a dumpling with a grudge: { body, edge }, the crimped edge flaps
 *   mixerBase, mixerHead, mixerBowl, mixerTool(i), mixerMotor, plug       the boss in its parts, `MIX` says where they sit
 *   cable(points)             its cable along points measured from the floor
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';
import { COUNTER, POTS } from './kitchenMap.js';
import { shiny } from './kitchenShine.js';

const TAU = Math.PI * 2, STEEL = 0xc0c9cf, DARK = 0x2d3138, RED = 0xd23f35, CREAM = 0xf6eed8, MINT = 0x6fa892, BRASS = 0xd9ae5a, DOUGH = 0xf3dfb4;
const METALS = [STEEL, BRASS, 0xc2ccd3, 0xb6bfc6, 0xe2e8ec, 0x8a939d];
/** A model whose parts in the colours of steel and brass are of metal, and all of it reflects the kitchen (kitchenShine.js). */
export function plated(mesh) {
    const { geometry: g, material: m } = mesh; if (!quality().detail) return mesh;
    if (!g.attributes.metal) { const c = g.attributes.color, metals = METALS.map(k => new THREE.Color(k).toArray()), out = new Uint8Array(c.count); for (let i = 0; i < c.count; i++) out[i] = metals.some(k => Math.abs(k[0] - c.getX(i)) + Math.abs(k[1] - c.getY(i)) + Math.abs(k[2] - c.getZ(i)) < 0.004) ? 255 : 0; g.setAttribute('metal', new THREE.BufferAttribute(out, 1, true)); }
    m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float metal; varying float vMetal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMetal = metal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMetal;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.92, vMetal); roughnessFactor = mix(roughnessFactor, 0.2, vMetal); diffuseColor.rgb = mix(diffuseColor.rgb * 0.76, sqrt(diffuseColor.rgb), vMetal);');
    };
    m.customProgramCacheKey = () => 'kitchen.plated'; shiny(m, 0.8);
    return mesh;
}
/** With `drawn` it is hit by the parts of `build` and looks like those of `drawn`. */
const smooth = (key, build, look = {}, drawn = null) => { const m = model(`kitchen.${key}`, build, drawn && (() => bake(drawn()))); if (drawn) m.material = kitMaterial(); Object.assign(m.material, { flatShading: false, roughness: 0.32, metalness: 0.08, ...look }); return plated(m); };
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

export const kettle = () => smooth('kettle', () => [p(lathe([[0, 0], [34, 0], [39, 10], [38, 34], [26, 58], [16, 64], [0, 65]]), 0x3f8fa8, 0, 0), p(cyl(17, 17, 4, 24), CREAM, 0, 65), p(ball(6), DARK, 0, 73), p(tube([[-34, 48, 0], [-34, 88, 0], [0, 104, 0], [34, 88, 0], [34, 48, 0]], 4, 28, 8), DARK), p(tube([[0, 30, -30], [0, 44, -50], [0, 62, -62]], 7, 12, 10), 0x3f8fa8), p(cyl(9, 7, 7, 16), BRASS, 0, 65, -64, { rx: -0.7 }), p(new THREE.TorusGeometry(38.6, 1.4, 6, 36), CREAM, 0, 4, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(17, 1.3, 6, 28), BRASS, 0, 64, 0, { rx: Math.PI / 2 }), ...painted(38, 23, 7, CREAM, 0xeab02a)]);
/** (Its panes are misted over: mist(k) 0 clear … 1 white.) */
export function sash(s) {
    const group = new THREE.Group(), glass = new THREE.Mesh(new THREE.PlaneGeometry(124, 224), new THREE.MeshBasicMaterial({ color: 0xc3dbe2, transparent: true, depthWrite: false, side: THREE.DoubleSide })); glass.position.x = s * 70; glass.userData.noHit = true;
    group.add(smooth(`sash${s}`, () => [...[6, 134].map(x => p(cushion(14, 240, 12, 3), MINT, s * x, 0)), ...[-114, 0, 114].map(y => p(cushion(138, y ? 14 : 8, 12, 3), MINT, s * 70, y)), p(cushion(9, 26, 6, 2), BRASS, s * 134, -30, 8), p(cushion(30, 8, 7, 3), BRASS, s * 122, -30, 14)]), glass);
    return { group, mist(k) { glass.material.opacity = 0.12 + 0.76 * k; } };
}
export const cord = () => smooth('cord', () => [p(cyl(1.4, 1.4, 74, 6), CREAM, 0, 40), p(lathe([[0, -9], [8, -6], [11, 2], [6, 11], [0, 13]], 18), RED)]);

// --- Pots ---
/** n flowers painted round a pot of radius r at height y, a dot between every two. */
const painted = (r, y, n, petal, heart) => Array.from({ length: n }, (_, k) => {
    const a = k / n * TAU, on = (geo, color, u, v, out, t) => { const b = a + u / r; return p(geo, color, Math.cos(b) * (r + out), y + v, Math.sin(b) * (r + out), { ry: -b, order: 'YXZ', ...t }); };
    return [...Array.from({ length: 5 }, (_, q) => on(ball(3.4, 8), petal, Math.cos(q * TAU / 5 + 0.3) * 4.4, Math.sin(q * TAU / 5 + 0.3) * 4.4, -0.4, { sx: 0.28 })), on(ball(2.6, 8), heart, 0, 0, 0.1, { sx: 0.4 }), on(ball(1.7, 6), petal, Math.PI * r / n, 9, -0.2, { sx: 0.3 }), on(ball(1.7, 6), petal, Math.PI * r / n, -9, -0.2, { sx: 0.3 })];
}).flat();
const LOOKS = [[0xd23f35, CREAM], [0x3d6ea8, 0xffffff], [0x5d9f86, CREAM], [0xb6bfc6, STEEL]];
export const pot = i => smooth(`pot${i}`, () => { const [c, trim] = LOOKS[i]; return [p(lathe([[0, 0], [38, 0], [43, 7], [43, 62], [46, 66], [43, 68], [40, 64], [40, 8], [0, 6]], 36), c), p(new THREE.TorusGeometry(44.5, 2.4, 8, 40), trim, 0, 66, 0, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(tube([[s * 42, 52, -12], [s * 58, 54, -9], [s * 58, 54, 9], [s * 42, 52, 12]], 3.6, 16, 8), DARK)), p(cyl(39, 39, 3, 32), STEEL, 0, 1), ...(i < 3 ? painted(43, 36, 7, trim, i === 1 ? RED : 0xeab02a) : [30, 38].map(y => p(new THREE.TorusGeometry(43, 0.9, 6, 40), 0x8a939d, 0, y, 0, { rx: Math.PI / 2 })))]; });
export const lid = i => smooth(`lid${i}`, () => [p(lathe([[44, 0], [45, 3], [30, 11], [0, 15]], 36), LOOKS[i][0]), p(cyl(5, 7, 7, 14), BRASS, 0, 17), p(new THREE.TorusGeometry(44.4, 1.3, 6, 40), LOOKS[i][1], 0, 1.4, 0, { rx: Math.PI / 2 }), p(ball(8), DARK, 0, 24, 0, { sy: 0.7 })]);
export const soup = i => smooth(`soup${i}`, () => [p(cyl(40, 40, 3, 32), POTS[i].soup), ...Array.from({ length: 12 }, (_, k) => p(ball(4 + k % 3, 8), POTS[i].soup, Math.cos(k * 2.4) * (8 + k * 2.4), 1, Math.sin(k * 2.4) * (8 + k * 2.4), { sy: 0.5 }))]);
export function flame() {
    const m = smooth('flame', () => Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU; return p(new THREE.ConeGeometry(4, 17, 6), i % 2 ? 0x59a8ff : 0x2f6cff, Math.cos(a) * 27, 9, Math.sin(a) * 27, { rx: Math.sin(a) * 0.5, rz: -Math.cos(a) * 0.5 }); }));
    m.material.emissive.set(0x3f7fff); m.material.emissiveIntensity = 0.9; m.castShadow = false; m.userData.noHit = true; return m;
}
export const knob = i => smooth(`knob${i}`, () => [p(cyl(17, 19, 9, 28), DARK, 0, 0, 0, { rx: Math.PI / 2 }), p(cushion(9, 34, 13, 4), LOOKS[i][0], 0, 0, -7), p(cushion(2.4, 12, 2, 0.8), 0xffffff, 0, 10, -14)]);
/** The puddle about a pot: lobes on the top of the stove and tongues down its front (world coordinates but for the pot's x). */
export function spill(i) {
    const y = COUNTER.y + 7, front = COUNTER.front - 540 - 6;
    const m = smooth(`spill${i}`, () => [p(cyl(92, 98, 5, 36), POTS[i].soup, 0, y - 1.5, 0, { sx: 1.25, sz: 0.66 }), ...Array.from({ length: 9 }, (_, k) => p(cyl(26, 28, 5, 20), POTS[i].soup, Math.cos(k * 2.1) * 98, y - 2, Math.sin(k * 2.1) * 40, { sy: 0.9 })), ...[-70, -28, 16, 62].map((x, k) => p(cushion(24 - k * 2, 60 + (k * 37) % 70, 6, 3), POTS[i].soup, x, y - 28 - ((k * 37) % 70) / 2, front)), ...Array.from({ length: 8 }, (_, k) => p(ball(9, 10), k % 2 ? 0xf08a34 : 0x7fae4c, Math.cos(k * 1.9) * 78, y + 2, Math.sin(k * 1.9) * 44, { sy: 0.6 }))], { roughness: 0.12 });
    m.position.set(POTS[i].x, groundLevel, 540); return m;
}

// --- Pierogi ---
/** What they look like: a half-moon of dough fried golden underneath, cheeks, and crackling on the forehead. */
function dumpling() {
    const dough = new THREE.SphereGeometry(24, 36, 26).toNonIndexed(), at = dough.attributes.position, col = [], c = new THREE.Color(), pale = new THREE.Color(0xeed6a2), gold = new THREE.Color(0xc98a44);
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i), fried = Math.max(0, Math.min(1, (-y - 6) / 16 + 0.25 * Math.sin(x * 0.7) * Math.sin(z * 0.9 + 1))); c.copy(pale).lerp(gold, fried * 0.75); col.push(c.r, c.g, c.b); }
    dough.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const out = [p(dough, null, 0, -1, 0, { sx: 1.36, sy: 0.84, sz: 0.64 })];
    for (const s of [-1, 1]) out.push(p(ball(6.8, 18), 0xffffff, s * 9.5, 3, 11.8), p(ball(3.2, 14), 0x1d1410, s * 9, 2.6, 17.2), p(ball(1, 8), 0xffffff, s * 9 + 1.2, 4, 20), p(cushion(14, 3.4, 4, 1.5), 0x7a4a22, s * 9.6, 11, 14, { rz: s * 0.42 }), p(ball(4.4, 12), 0xe39a72, s * 19.5, -5, 10, { sz: 0.35, ry: s * 0.6 }));
    out.push(p(cushion(14, 5.4, 3, 2), 0x6a241c, 0, -8, 14.4), ...[-1, 0, 1].map(i => p(box(2.6, 2.4, 1), 0xffffff, i * 3.8, -6.6, 16)));
    for (let i = 0; i < 9; i++) out.push(p(cushion(4 + i % 3 * 1.6, 3, 3.6, 1), [0x8a4a22, 0xb8692e, 0xe0b26a][i % 3], (i - 4) * 4.4, 18.6 - Math.abs(i - 4) * 1.5, (i % 2 ? 3 : -2), { rz: i * 1.3, ry: i }));
    return out;
}
/** The edge pressed shut with the fingers: a ruffle from the dough outwards, thick at its foot. */
function crimp() {
    const nu = 78, nv = 5, pos = [], col = [], index = [], a0 = new THREE.Color(0xe2c488), a1 = new THREE.Color(0xf7e8c4), c = new THREE.Color(), n = 13;
    for (const side of [1, -1]) { const from = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * Math.PI, v = j / nv, w = Math.cos(a * n * 2), r = 1 + 0.05 * v * w; pos.push(Math.cos(a) * (25 + v * 17) * r, -5 + Math.sin(a) * (15 + v * 15) * r, w * v * 2.6 + side * 2.2 * (1 - 0.6 * v) * (j === nv ? 0.2 : 1)); c.copy(a0).lerp(a1, 0.5 + 0.5 * w * side); col.push(c.r, c.g, c.b); }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = from + j * (nu + 1) + i, b = a + 1, d = a + nu + 1; if (side > 0) index.push(a, d, b, b, d, d + 1); else index.push(a, b, d, b, d + 1, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); return [p(g, null)];
}
export const pierog = () => ({
    body: smooth('pierog.body', () => [p(ball(24, 22), DOUGH, 0, -2, 0, { sx: 1.35, sy: 0.72, sz: 0.62 }), p(ball(17, 16), 0xeacb92, 0, -9, 2, { sx: 1.3, sy: 0.5, sz: 0.62 }), ...[-1, 1].flatMap(s => [p(ball(6.4, 14), 0xffffff, s * 9.5, 3, 12), p(ball(3, 10), 0x1d1410, s * 9, 2.6, 17.4), p(cushion(13, 3, 4, 1.4), 0x7a4a22, s * 9.6, 10.4, 14, { rz: s * 0.42 })]), p(cushion(13, 2.6, 3, 1), 0x7a3324, 0, -7, 15.6), ...[[-20, 6], [15, 11], [24, 2], [-9, 13]].map(([x, y], i) => p(cushion(7, 4, 5, 1.6), i % 2 ? 0xb8642c : 0xd99a4a, x, y, 6 - i * 3, { rz: i }))], { roughness: 0.42 }, dumpling),
    edge: smooth('pierog.edge', () => Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return p(ball(7.4, 10), i % 2 ? 0xf8e8c4 : 0xead09c, Math.cos(a) * 35, 1 + Math.sin(a) * 17, 0, { sz: 0.5, sx: 0.9 }); }), { roughness: 0.42, side: THREE.DoubleSide }, crimp),
});

// --- The Mixer ---
export const MIX = Object.freeze({ hinge: [0, 128, -44], tools: [0, 18, 146], bowl: [0, 12, 34], motor: [0, 138, 12] }); // the head's hinge, the bowl and the motor on the base; the tools' hub in the head's own frame, on its nose
export const mixerBase = () => smooth('mixer.base', () => [p(cushion(96, 16, 190, 7), RED, 0, 8, 0), p(cushion(90, 6, 184, 3), DARK, 0, 1.5, 0), p(cushion(66, 112, 48, 16), RED, 0, 70, -50), p(cushion(68, 9, 52, 4), STEEL, 0, 122, -48), p(cyl(9, 9, 84, 18), STEEL, 0, 128, -44, { rz: Math.PI / 2 }), p(cyl(46, 48, 5, 36), STEEL, 0, 17, 34), ...[-1, 1].flatMap(s => [p(cyl(12, 12, 7, 24), STEEL, s * 34, 64, -48, { rz: Math.PI / 2 }), p(cushion(4, 18, 5, 2), DARK, s * 39, 64, -48, { rx: 0.5 }), ...[-70, 74].map(z => p(cyl(9, 11, 8, 14), DARK, s * 36, 0, z))])]);
export const mixerBowl = () => smooth('mixer.bowl', () => [p(lathe([[0, 6], [26, 6], [28, 0], [34, 0], [32, 8], [50, 30], [58, 66], [61, 70], [58, 72], [54, 66], [46, 32], [26, 11], [0, 10]], 40), STEEL), p(lathe([[0, 52], [30, 54], [52, 50]], 30), DOUGH), p(tube([[58, 60, 0], [80, 56, 0], [78, 30, 0], [50, 26, 0]], 4.5, 20, 8), STEEL)], { metalness: 0.3 });
/** Its head about the hinge, nose to +z, with a face: two dials for eyes. */
export const mixerHead = () => smooth('mixer.head', () => {
    const out = [p(lathe([[0, -52], [26, -50], [39, -36], [43, 0], [42, 60], [36, 100], [24, 118], [0, 122]], 40), RED, 0, 18, 0, { rx: Math.PI / 2, sx: 1 }), p(lathe([[43.8, 22], [45, 25], [45, 36], [43.8, 39]], 40), STEEL, 0, 18, 0, { rx: Math.PI / 2 }), p(cyl(15, 15, 10, 26), STEEL, 0, 18, 120, { rx: Math.PI / 2 }), p(cyl(9, 9, 5, 20), DARK, 0, 18, 126, { rx: Math.PI / 2 }), p(cyl(27, 31, 18, 30), STEEL, 0, -20, 78), p(cushion(7, 26, 9, 3), DARK, 0, 40, 104)];
    for (const s of [-1, 1]) out.push(p(ball(14, 20), 0xffffff, s * 19, 47, 84), p(ball(6.4, 14), 0x24160f, s * 19.5, 49, 95.6), p(ball(2, 8), 0xffffff, s * 17.5, 52, 101), p(cushion(33, 9, 26, 4), 0xa72b24, s * 19.5, 60, 85, { rz: s * 0.36, rx: 0.2 }), p(cushion(3, 16, 86, 2), CREAM, s * 43.4, 16, -2), ...Array.from({ length: 6 }, (_, i) => p(box(3, 20, 3), DARK, s * 37, 18, -42 + i * 5, { ry: s * 0.4 })));
    for (let i = -2; i <= 2; i++) out.push(p(profile([[-4, 0], [4, 0], [0, -10]], 5), 0xffffff, i * 9, 2 + Math.abs(i) * 1.6, 109 - Math.abs(i) * 3)); // teeth
    return out;
});
/** 0 whisk, 1 dough hook, 2 beater: hanging from the origin, 60 long. */
export const mixerTool = i => smooth(`mixer.tool${i}`, () => {
    const out = [p(cyl(5, 5, 20, 14), STEEL, 0, -8), p(cyl(9, 9, 7, 16), DARK, 0, -18)];
    if (i === 0) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI, c = Math.cos(a), s = Math.sin(a), arc = []; for (let j = 0; j <= 14; j++) { const b = j / 14 * Math.PI, r = Math.sin(b) * 21 * (0.6 + 0.4 * Math.sin(b)), y = -20 - 48 * Math.sin(b / 2) ** 1.4; arc.push([r * c, y, r * s]); } out.push(p(tube(arc, 1.6, 22, 5), 0xe2e8ec), p(tube(arc.map(([x, y, z]) => [-x, y, -z]), 1.6, 22, 5), 0xe2e8ec)); }
    if (i === 1) out.push(p(tube([[0, -20, 0], [20, -30, 0], [19, -50, 8], [-4, -62, 10], [-20, -56, 0], [-18, -46, -6]], 5.4, 36, 10), 0xe2e8ec), p(ball(8, 12), DOUGH, -8, -60, 8));
    if (i === 2) out.push(p(new THREE.TorusGeometry(21, 3.6, 8, 30), 0xe2e8ec, 0, -44, 0, { sy: 1.15 }), p(cushion(5, 46, 6, 2), 0xe2e8ec, 0, -44), ...[-1, 1].map(s => p(cushion(28, 4.4, 5, 2), 0xe2e8ec, s * 7, -44 + s * 3, 0, { rz: 0.6 })));
    return out;
}, { metalness: 0.35 });
export const mixerMotor = () => smooth('mixer.motor', () => [p(cyl(27, 27, 52, 30), 0x8a939d, 0, 0, 0, { rx: Math.PI / 2 }), ...Array.from({ length: 10 }, (_, i) => p(cushion(7, 9, 46, 3), 0xe07f3a, Math.cos(i / 10 * TAU) * 27, Math.sin(i / 10 * TAU) * 27, 0, { rz: i / 10 * TAU })), p(cyl(12, 12, 66, 20), BRASS, 0, 0, 0, { rx: Math.PI / 2 }), p(cushion(22, 10, 30, 3), 0xffdf5a, 0, 32, 0)], { metalness: 0.3 });
export const plug = () => smooth('plug', () => [p(cyl(15, 12, 22, 24), DARK, 0, 0, -8, { rx: Math.PI / 2 }), p(cyl(7, 5, 12, 14), DARK, 0, 0, -24, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(2.4, 2.4, 14, 10), STEEL, s * 6, 0, 8, { rx: Math.PI / 2 }))]);
export function cable(key, points) { const m = smooth(`cable.${key}`, () => [p(tube(points.map(([x, y, z]) => [x, y + groundLevel, z]), 4, points.length * 8, 7), 0x3a3f47)]); m.userData.noHit = true; return m; }
