/**
 * Trees, bushes and rocks on the islands. Scenery only: they are drawn, never collided with, and their place comes
 * from the map's seed through a stream of their own, so every player on a map sees the same woods and the woods never
 * move anything that is placed after them.
 *
 * Woods grow in clumps on gentle ground, pines higher up, broadleaf trees low, palms behind the beaches, rocks on the
 * slopes and along the shore. Nothing grows on a pad (terrain.js addTerrainPad): bases, villages, units and the start
 * area keep clear ground, as does everything in RULES.keepOut (a flag's surroundings).
 *
 * Drawing: the islands are cut into squares; each holds one InstancedMesh per kind, drawn only when it is in view and
 * within the level's reach (core/quality.js treeRange). Towards that edge the trees sink into the ground in the vertex
 * shader, so none pops in. Their number follows the level too: every square keeps its trees in random order and a lower
 * level simply draws fewer of them.
 */
import { MAP_BOUNDARY } from '../config.js';
import { gfxRoot, camera } from '../core/scene.js';
import { bake, kitMaterial, part } from '../core/meshkit.js';
import { offSeed } from '../core/offSeed.js';
import { onQualityChange, quality } from '../core/quality.js';
import { RULES } from '../game/rules.js';
import { solidWorld } from './solidWorld.js';

const CHUNK = 300; // world units a side
const uniforms = { uTime: { value: 0 }, uReach: { value: 1000 } };
const chunks = []; // { x, z, meshes: [InstancedMesh with userData.total] }
let root = null;

const cone = (r, h, y, color, sides = 6) => part(new THREE.ConeGeometry(r, h, sides, 1, true), color, { y: y + h / 2, ry: y });
const trunk = (r, h, color) => part(new THREE.CylinderGeometry(r * 0.7, r, h, 5, 1, true), color, { y: h / 2 });
/** Low-poly models, foot at y 0, about 30–60 triangles each. */
const MODELS = {
    pine: () => bake([trunk(0.35, 2.2, 0x5b4531), cone(2.3, 3.6, 1.4, 0x2f5a35), cone(1.8, 3.2, 3.4, 0x376a3d), cone(1.15, 2.8, 5.4, 0x437a47)]),
    broadleaf: () => bake([trunk(0.42, 2.8, 0x6a5038), part(new THREE.IcosahedronGeometry(2.3, 0), 0x4d7a34, { y: 4.3, sy: 0.85 }), part(new THREE.IcosahedronGeometry(1.5, 0), 0x5f8f3e, { x: 1.1, y: 5.5, z: 0.5 })]),
    palm: () => bake([
        ...[0, 1, 2].map(i => part(new THREE.CylinderGeometry(0.2, 0.26, 2.1, 4, 1, true), 0x8a7050, { x: 0.18 * i * i, y: 1 + i * 2, rz: -0.12 * i })),
        ...[0, 1, 2, 3, 4, 5, 6].map(i => part(new THREE.ConeGeometry(0.62, 3.6, 3, 1, true).translate(0, 1.8, 0), i % 2 ? 0x5d8c3a : 0x4c7a33, { x: 0.8, y: 6, rz: -1.95, ry: (i / 7) * Math.PI * 2, order: 'YXZ', sz: 0.35 })),
    ]),
    bush: () => bake([part(new THREE.IcosahedronGeometry(1, 0), 0x587d38, { y: 0.45, sy: 0.75 }), part(new THREE.IcosahedronGeometry(0.7, 0), 0x6c8f45, { x: 0.8, y: 0.4, z: 0.3 })]),
    rock: () => bake([part(new THREE.DodecahedronGeometry(1, 0), 0x7d766b, { y: 0.35, sx: 1.2, sy: 0.75 })]),
};
const HEIGHT = { pine: 8.2, broadleaf: 6.5, palm: 7, bush: 1.2, rock: 1 }; // for the sway

function material(kind) {
    const m = kitMaterial({ roughness: 0.95, metalness: 0, side: kind === 'palm' ? THREE.DoubleSide : THREE.FrontSide });
    const sway = kind === 'rock' ? 0 : kind === 'palm' ? 0.35 : 0.16;
    m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uReach;').replace('#include <begin_vertex>', `#include <begin_vertex>
            vec3 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            transformed *= 1.0 - smoothstep(uReach * 0.82, uReach, distance(foot, cameraPosition));
            float bend = ${sway.toFixed(2)} * pow(max(position.y, 0.0) / ${HEIGHT[kind].toFixed(1)}, 2.0);
            transformed.x += bend * sin(uTime * 1.3 + foot.x * 0.05 + foot.z * 0.03); transformed.z += bend * 0.6 * sin(uTime * 1.7 + foot.z * 0.06);`);
    };
    m.customProgramCacheKey = () => `forest-${kind}`;
    return m;
}

/** A small seeded stream (mulberry32) and noise of our own: the map's seed decides, the map's stream is not touched. */
function stream(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x, y) => { const h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); return ((Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296); };
function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Plant every island (called by world/terrain.js finalizeTerrain with its height fields: { x0, z0, nx, nz, h, coast, pad }). */
export function plantForests(fields, { cell = 12, surface = -48 } = {}) {
    const rand = stream((window.__vpSeed ?? 1) ^ 0x7f4a7c15), sorted = new Map(); // 'cx,cz' → { kind: [matrix numbers, colour] }
    const add = (kind, x, y, z, s, lean = 0.06) => {
        const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
        if (!sorted.has(key)) sorted.set(key, {});
        (sorted.get(key)[kind] ??= []).push({ x, y, z, s, sy: s * (0.85 + rand() * 0.35), turn: rand() * 6.283, tilt: (rand() - 0.5) * lean, shade: 0.8 + rand() * 0.4, warm: rand() });
    };
    for (const f of fields) {
        const { nx, nz, h, coast, pad } = f;
        for (let j = 1; j < nz - 2; j++) for (let i = 1; i < nx - 2; i++) {
            const k = j * nx + i, e = h[k];
            if (e <= 0.3 || pad[k] > 0 || pad[k + 1] > 0 || pad[k + nx] > 0 || pad[k + nx + 1] > 0) continue;
            const a = h[k], b = h[k + 1], c = h[k + nx], d = h[k + nx + 1], slope = (Math.max(a, b, c, d) - Math.min(a, b, c, d)) / cell;
            const x0 = f.x0 + i * cell, z0 = f.z0 + j * cell;
            if (RULES.keepOut?.some(s => Math.hypot(x0 - s.x, z0 - s.z) < s.r + cell)) continue;
            const put = (kind, s, lean) => { // somewhere in this cell, on the lower of its facets so nothing floats
                const u = rand(), v = rand(), y = Math.min(a + (b - a) * u + (c - a) * v, d + (c - d) * (1 - u) + (b - d) * (1 - v), a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
                add(kind, x0 + u * cell, surface + y - 0.25 * s, z0 + v * cell, s, lean);
            };
            const wood = noise(x0 * 0.011 + 40, z0 * 0.011 + 90) * 0.7 + noise(x0 * 0.037, z0 * 0.037) * 0.3; // clumps and clearings
            if (coast[k] < 30) { // behind the beach
                if (coast[k] > 14 && rand() < 0.09 && slope < 0.5) put('palm', 0.85 + rand() * 0.45, 0.25);
                else if (rand() < 0.035) put('rock', 0.8 + rand() * 1.6, 0.6);
                continue;
            }
            if (slope > 0.85 || e > 46) { if (rand() < 0.09) put('rock', 0.9 + rand() * 2.4, 0.6); continue; } // bare rock
            if (wood > 0.48) {
                const n = wood > 0.62 ? 2 : 1, high = e > 17 + 8 * noise(x0 * 0.02, z0 * 0.02);
                for (let t = 0; t < n; t++) if (rand() < 0.72) put(high || rand() < 0.22 ? 'pine' : 'broadleaf', 0.75 + rand() * 0.55);
            } else if (rand() < 0.1) put(rand() < 0.8 ? 'bush' : 'broadleaf', 0.8 + rand() * 0.7);
        }
    }
    offSeed(() => build(sorted));
    applyLevel(quality());
}

function build(sorted) {
    root = new THREE.Group(); root.name = 'forests'; gfxRoot.add(root);
    const geos = {}, mats = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    for (const [key, kinds] of sorted) {
        const [cx, cz] = key.split(',').map(v => (Number(v) + 0.5) * CHUNK), meshes = [];
        for (const [kind, list] of Object.entries(kinds)) {
            geos[kind] ??= MODELS[kind](); mats[kind] ??= material(kind);
            const mesh = new THREE.InstancedMesh(geos[kind], mats[kind], list.length); // planted cell by cell: shuffle, so fewer of them are fewer everywhere
            for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(hash(i, list.length) * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
            list.forEach((t, i) => {
                mesh.setMatrixAt(i, m.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(t.tilt, t.turn, t.tilt * 0.7)), s.set(t.s, t.sy, t.s)));
                mesh.setColorAt(i, c.setRGB(t.shade * (0.92 + t.warm * 0.22), t.shade, t.shade * (0.95 - t.warm * 0.12)));
            });
            mesh.userData.total = list.length;
            mesh.castShadow = kind !== 'bush'; mesh.receiveShadow = true;
            mesh.matrixAutoUpdate = false;
            mesh.computeBoundingSphere();
            root.add(mesh); meshes.push(mesh);
        }
        chunks.push({ x: cx, z: cz, meshes });
    }
}
function applyLevel(level) {
    uniforms.uReach.value = level.treeRange;
    for (const chunk of chunks) for (const mesh of chunk.meshes) mesh.count = Math.ceil(mesh.userData.total * level.trees);
}
onQualityChange(applyLevel);

/** Per drawn frame (world/sky.js): the wind, and which squares are within reach. None in a room or over open sea far out. */
export function updateForests(time, outdoors) {
    if (!root) return;
    root.visible = outdoors && !solidWorld() && Math.abs(camera.position.x) < MAP_BOUNDARY * 2;
    if (!root.visible) return;
    uniforms.uTime.value = time;
    const reach = uniforms.uReach.value + CHUNK * 0.71;
    for (const c of chunks) { const near = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < reach; for (const m of c.meshes) m.visible = near; }
}
export const forestStats = () => ({ chunks: chunks.length, trees: chunks.reduce((n, c) => n + c.meshes.reduce((k, m) => k + m.count, 0), 0) });
