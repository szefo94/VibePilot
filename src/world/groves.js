/**
 * Trees, bushes and boulders of the new islands (world/landscape.js). Scenery only, like world/forests.js: never collided with.
 *
 * What grows where follows the land: broadleaf woods in the damp valleys, birches at their edges, pines on the higher and
 * drier slopes, palms behind the beaches, boulders under rock faces and along streams, nothing on bare rock, pads and water.
 * The same thickness of wood (woodAt) also darkens the ground shader's forest floor, so woods have a soft edge on the ground.
 *
 * Drawing: squares of one InstancedMesh per kind. Each kind has two models, a full one near the camera and one of a few
 * triangles further off; both use the same instances, so a square only changes its geometry.
 */
import { MAP_BOUNDARY } from '../config.js';
import { gfxRoot } from '../core/scene.js';
import { bake, part } from '../core/meshkit.js';
import { onQualityChange, quality } from '../core/quality.js';
import { solidWorld } from './solidWorld.js';
import { FINE, SURFACE, fbm, noise, smooth } from './landscape.js';
import { litByLandSun } from './landMesh.js';

const SQUARE = 256, NEAR = 190, SMALL = { bush: 0.45, boulder: 0.45 }; // units a side · nearer than this a square shows the full models · share of the reach for what is too small to see from afar
const uniforms = { uWind: { value: 0 }, uReach: { value: 1000 } };
const squares = []; // { x, z, meshes: [InstancedMesh with userData { total, near, far }] }
let root = null;

/** A small stream of our own: the seed decides, the map's stream is not touched. */
function stream(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// --- Models (foot at y 0) ---------------------------------------------------------------------------------------------------
/** Dents and swells on a round shape, the same for points that coincide, so the surface stays closed. */
function lump(geo, amount, at) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amount * noise(x * 1.7 + at, y * 1.7 + z * 2.3 + at * 3); p.setXYZ(i, x * k, y * k, z * k); }
    return geo;
}
const ball = (r, detail, at, color, t) => part(lump(new THREE.IcosahedronGeometry(1, detail), 0.34, at), color, { ...t, sx: r * (t.wide ?? 1), sy: r * (t.high ?? 0.86), sz: r * (t.wide ?? 1) });
const stem = (r, h, color, sides = 5) => part(new THREE.CylinderGeometry(r * 0.6, r, h, sides, 1, true), color, { y: h / 2 });
/** A ring of drooping branches: a cone whose rim goes up and down. */
function skirt(r, h, y, color, sides, turn) {
    const g = new THREE.ConeGeometry(r, h, sides, 1, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const a = Math.round(Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2) * sides), odd = ((a % 2) + 2) % 2; p.setXYZ(i, p.getX(i) * (odd ? 0.74 : 1.08), p.getY(i) + (odd ? 0.3 : -0.12), p.getZ(i) * (odd ? 0.74 : 1.08)); }
    return part(g, color, { y: y + h / 2, ry: turn });
}
/** Leaves catch light as one round crown, not as facets: normals away from the crown's middle, darker inside and below. */
function leafy(geo, middle, from, to, keepBelow = 0) {
    const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, v = new THREE.Vector3(), f = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y < keepBelow) continue;
        v.set(p.getX(i), (y - middle) * 1.1, p.getZ(i)).normalize(); f.fromBufferAttribute(n, i);
        v.multiplyScalar(0.72).addScaledVector(f, 0.45).normalize();
        n.setXYZ(i, v.x, v.y, v.z);
        const k = 0.56 + 0.56 * smooth(from, to, y);
        c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    return geo;
}
const BARK = 0x5d4a37, MODELS = {
    broadleaf: [
        () => leafy(bake([stem(0.42, 3.2, BARK), ball(2.5, 1, 1, 0x587f35, { y: 4.6 }), ball(1.7, 1, 2, 0x648c3b, { x: 1.5, y: 5.2, z: 0.7 }), ball(1.6, 1, 3, 0x527a33, { x: -1.3, y: 4.3, z: -1 }), ball(1.3, 0, 4, 0x6d9440, { x: -0.3, y: 6.6, z: 0.2 })]), 4.4, 2.4, 7, 2.2),
        () => leafy(bake([ball(3, 0, 1, 0x5b8237, { y: 4.7, wide: 1.05, high: 0.95 })]), 4.2, 2, 7),
    ],
    birch: [
        () => leafy(bake([stem(0.22, 5, 0xd8d4c6), ball(1.5, 1, 5, 0x7a9644, { y: 5.6, high: 1.35 }), ball(1.1, 1, 6, 0x86a04b, { x: 0.5, y: 7.2, z: -0.3, high: 1.2 }), ball(0.9, 0, 7, 0x7c9944, { x: -0.7, y: 4.4, z: 0.5 })]), 5.6, 3.2, 8.4, 3),
        () => leafy(bake([ball(1.7, 0, 5, 0x728f41, { y: 5.9, high: 1.6 })]), 5.6, 3, 8.4),
    ],
    pine: [
        () => leafy(bake([stem(0.36, 2.6, 0x54402f), skirt(2.7, 3.2, 1.5, 0x2f5233, 10, 0), skirt(2.2, 3, 3.3, 0x345a37, 10, 0.5), skirt(1.65, 2.7, 5.1, 0x3b633c, 8, 0.2), skirt(1.05, 2.6, 6.8, 0x446d42, 8, 0.8)]), 1.5, 1.2, 9, 1.35),
        () => leafy(bake([part(new THREE.ConeGeometry(2.4, 7.8, 5, 1, true), 0x355a37, { y: 5.3 })]), 1.5, 1.2, 9),
    ],
    palm: [() => bake([
        ...[0, 1, 2, 3].map(i => part(new THREE.CylinderGeometry(0.2, 0.26, 1.9, 5, 1, true), 0x8a7050, { x: 0.13 * i * i, y: 0.9 + i * 1.75, rz: -0.1 * i })),
        ...Array.from({ length: 8 }, (_, i) => part(new THREE.ConeGeometry(0.7, 3.9, 3, 2, true).translate(0, 1.95, 0), i % 2 ? 0x6b9440 : 0x567f38, { x: 1.2, y: 7, rz: -1.75 - (i % 3) * 0.22, ry: (i / 8) * Math.PI * 2, order: 'YXZ', sz: 0.3 })),
    ])],
    bush: [
        () => leafy(bake([ball(1.1, 1, 8, 0x5f7f3a, { y: 0.55 }), ball(0.8, 0, 9, 0x718f45, { x: 0.9, y: 0.45, z: 0.4 })]), 0.2, -0.2, 1.4),
        () => leafy(bake([ball(1.3, 0, 8, 0x65853e, { y: 0.5 })]), 0.2, -0.2, 1.4),
    ],
    boulder: [
        () => bake([part(lump(new THREE.IcosahedronGeometry(1, 1), 0.6, 11), 0x837b6e, { y: 0.3, sx: 1.25, sy: 0.85, sz: 0.95 })]),
        () => bake([part(lump(new THREE.IcosahedronGeometry(1, 0), 0.5, 11), 0x837b6e, { y: 0.3, sx: 1.25, sy: 0.85, sz: 0.95 })]),
    ],
};
const SWAY = { broadleaf: [0.18, 7], birch: [0.3, 8.5], pine: [0.14, 9.4], palm: [0.4, 8], bush: [0.05, 1.5], boulder: [0, 1] };

function material(kind) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: kind === 'boulder', side: kind === 'palm' ? THREE.DoubleSide : THREE.FrontSide });
    const reach = `(uReach * ${(SMALL[kind] ?? 1).toFixed(2)})`;
    m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind, uReach; varying vec3 vFoot;').replace('#include <begin_vertex>', `#include <begin_vertex>
            vFoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            transformed *= 1.0 - smoothstep(${reach} * 0.82, ${reach}, distance(vFoot, cameraPosition)); // sinks into the ground at the edge of what is drawn
            float bend = ${SWAY[kind][0].toFixed(2)} * pow(max(position.y, 0.0) / ${SWAY[kind][1].toFixed(1)}, 2.0);
            transformed.x += bend * sin(uWind * 1.3 + vFoot.x * 0.05 + vFoot.z * 0.03); transformed.z += bend * 0.6 * sin(uWind * 1.7 + vFoot.z * 0.06);`);
        litByLandSun(shader, 'vFoot');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFoot;');
    };
    m.customProgramCacheKey = () => `grove-${kind}`;
    return m;
}

// --- Planting ---------------------------------------------------------------------------------------------------------------
/** How thick the woods are at grid point k of a field, 0…1. */
export function woodAt(f, k, x, z) {
    const e = f.h[k];
    if (e < 2 || f.sd[k] < 20 || f.flat[k] > 0.25 || f.river[k] > 0.1 || k < f.nx || k >= f.h.length - f.nx) return 0;
    const slope = Math.hypot(f.h[k + 1] - f.h[k - 1], f.h[k + f.nx] - f.h[k - f.nx]) / (2 * FINE);
    const want = 0.64 + 0.75 * fbm(x / 150 + 20, z / 150 + 60, 3) + 0.55 * (f.damp[k] - 0.42) - 0.1 * f.flat[k];
    return smooth(0.42, 0.66, want) * (1 - smooth(0.7, 1.05, slope)) * (1 - smooth(50, 72, e)) * smooth(18, 34, f.sd[k]);
}

/** Plant every landmass (after finishLand). */
export function plantGroves(fields) {
    const rand = stream((window.__vpSeed ?? 1) ^ 0x2c1b3c6d), sorted = new Map(), STEP = 2; // one try per 2 × 2 fine cells
    for (const f of fields) {
        const { nx, nz, h } = f;
        for (let j = 2; j < nz - 3; j += STEP) for (let i = 2; i < nx - 3; i += STEP) {
            const k = j * nx + i, r = rand(), u = rand() * STEP, v = rand() * STEP;
            if (h[k] < 0.8 || f.flat[k] > 0.12) continue;
            const x = f.x0 + (i + u) * FINE, z = f.z0 + (j + v) * FINE, e = h[k], slope = Math.hypot(h[k + 1] - h[k - 1], h[k + nx] - h[k - nx]) / (2 * FINE), wood = woodAt(f, k, x, z), sd = f.sd[k];
            const place = (kind, s, lean = 0.07) => {
                const a = i + Math.floor(u), b = j + Math.floor(v), q = b * nx + a, fu = u % 1, fv = v % 1;
                if (f.river[q] > 0.25 && kind !== 'boulder' || f.flat[q] > 0.12) return;
                const y = SURFACE + h[q] * (1 - fu) * (1 - fv) + h[q + 1] * fu * (1 - fv) + h[q + nx] * (1 - fu) * fv + h[q + nx + 1] * fu * fv - (0.12 + slope * 0.4) * s;
                const key = `${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`;
                if (!sorted.has(key)) sorted.set(key, {});
                (sorted.get(key)[kind] ??= []).push({ x, y, z, s, sy: s * (0.85 + rand() * 0.4), turn: rand() * 6.283, tilt: (rand() - 0.5) * lean, shade: 0.8 + rand() * 0.36, warm: rand() });
            };
            if (sd < 34 && e < 4.5) { // behind the beach
                if (sd > 13 && r < 0.05 * smooth(-0.2, 0.3, noise(x / 70, z / 70))) place('palm', 0.8 + rand() * 0.5, 0.35);
                else if (r > 0.99) place('boulder', 0.6 + rand() * 1.6, 0.8);
                else if (sd > 24 && r > 0.95) place('bush', 0.8 + rand() * 0.8);
                continue;
            }
            if (f.river[k] > 0.12) { if (r < 0.12) place('boulder', 0.5 + rand() * 1.1, 0.8); continue; }
            if (slope > 0.62 && r > wood * 0.7) { if (r < 0.03) place(rand() < 0.4 && e < 60 ? 'pine' : 'boulder', 0.7 + rand() * 1.3, 0.5); continue; }
            if (r < wood * 0.88) {
                const high = smooth(14, 40, e + 14 * noise(x / 90, z / 90)), young = wood < 0.6 ? 0.8 : 1, pick = rand();
                if (pick < 0.12 + 0.86 * high) place('pine', (0.75 + rand() * 0.6) * young);
                else if (pick < 0.12 + 0.86 * high + (wood < 0.7 ? 0.3 : 0.08)) place('birch', 0.75 + rand() * 0.45);
                else place('broadleaf', (0.8 + rand() * 0.65) * young);
            } else if (r > 1 - 0.035 - 0.09 * smooth(0, 0.5, wood)) place('bush', 0.7 + rand() * 0.9);
            else if (r > 0.957 && r < 0.9625 && e < 45) place(rand() < 0.6 ? 'broadleaf' : 'birch', 0.9 + rand() * 0.6); // a lone tree on the meadow
            else if (r > 0.95 && r < 0.957 + 0.02 * smooth(30, 60, e)) place('boulder', 0.5 + rand() * 1.5, 0.8);
        }
    }
    build(sorted, rand);
    applyLevel(quality());
}

function build(sorted, rand) {
    root = new THREE.Group(); root.name = 'groves'; gfxRoot.add(root);
    const models = {}, mats = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    for (const [key, kinds] of sorted) {
        const [cx, cz] = key.split(',').map(v => (Number(v) + 0.5) * SQUARE), meshes = [];
        for (const [kind, list] of Object.entries(kinds)) {
            models[kind] ??= MODELS[kind].map(make => make()); mats[kind] ??= material(kind);
            const mesh = new THREE.InstancedMesh(models[kind][0], mats[kind], list.length);
            for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } // so that fewer of them are fewer everywhere
            list.forEach((t, i) => {
                mesh.setMatrixAt(i, m.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(t.tilt, t.turn, t.tilt * 0.7)), s.set(t.s, t.sy, t.s)));
                mesh.setColorAt(i, c.setRGB(t.shade * (0.78 + t.warm * 0.24), t.shade * 0.86, t.shade * (0.9 - t.warm * 0.2)));
            });
            mesh.userData = { total: list.length, reach: SMALL[kind] ?? 1, near: models[kind][0], far: models[kind].at(-1) };
            mesh.castShadow = kind !== 'bush'; mesh.receiveShadow = true;
            mesh.matrixAutoUpdate = false;
            mesh.computeBoundingSphere();
            root.add(mesh); meshes.push(mesh);
        }
        squares.push({ x: cx, z: cz, meshes });
    }
}
function applyLevel(level) {
    uniforms.uReach.value = level.treeRange;
    for (const q of squares) for (const mesh of q.meshes) mesh.count = Math.ceil(mesh.userData.total * level.trees);
}
onQualityChange(applyLevel);

/** Per drawn frame (world/sky.js): wind, which squares are in reach and which of them are near enough for the full models. */
export function updateGroves(time, camera, outdoors) {
    if (!root) return;
    root.visible = outdoors && !solidWorld() && Math.abs(camera.position.x) < MAP_BOUNDARY * 2;
    if (!root.visible) return;
    uniforms.uWind.value = time;
    const p = camera.position;
    for (const q of squares) {
        const dx = Math.max(0, Math.abs(q.x - p.x) - SQUARE / 2), dz = Math.max(0, Math.abs(q.z - p.z) - SQUARE / 2), d = Math.hypot(dx, dz), near = Math.hypot(d, Math.max(0, p.y - SURFACE - 40)) < NEAR;
        for (const m of q.meshes) { m.visible = d < uniforms.uReach.value * m.userData.reach; m.geometry = near ? m.userData.near : m.userData.far; }
    }
}
export const groveStats = () => ({ squares: squares.length, trees: squares.reduce((n, q) => n + q.meshes.reduce((k, m) => k + m.count, 0), 0) });
