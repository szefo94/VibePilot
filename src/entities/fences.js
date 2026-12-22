/**
 * Base compounds: a fenced perimeter around every land base's core (hangars, airport, trucks — the tanks patrol
 * outside the wire), watchtowers with searchlights at the corners, and a gate facing the map centre.
 *
 * What the fence means in play:
 *   alert zone   flying low inside the perimeter trips the base alarm — its turrets fire faster, its searchlights
 *                turn red, and you get a warning (updateBasePerimeters)
 *   towers       hold the searchlights; bombs and missiles knock towers and fence sections down (_damageFenceNear),
 *                and a fallen tower's searchlight goes dark. Towers are solid: flying into one is a crash.
 *   damage       the fence scorches and sags as the base loses units (_updateFenceDamageState)
 *
 * Where the wire, the gate and the towers stand is decided in entities/compoundPlan.js; this file builds and runs them.
 */
import { waterLevel } from '../config.js';
import { tr } from '../core/i18n.js';
import { scene } from '../core/scene.js';
import { heightAt } from '../world/terrain.js';
import { _fenceRegistry, _flagMeshes, baseMarkers, groundUnits } from './registry.js';
import { civilianSites } from './civilians.js';
import { planCompounds } from './compoundPlan.js';
import { disposeGroup, markShared } from '../core/utils.js';
import { createVirtualLight, removeVirtualLight } from '../effects/lightBudget.js';
import { bake, kitMaterial, part } from '../core/meshkit.js';
import { batch, batchLook, mergeStatic } from '../core/batches.js';
import { lookMaterial } from '../core/skins.js';
import { boomLook, boothLook, gatePillarLook, sandbagLook, watchtowerLook } from './looks/buildings.js';
import { offSeed } from '../core/offSeed.js';
import { plane } from '../player/plane.js';
import { triggerGameOver } from '../game/gameOver.js';
import { roomHold, solidWorld } from '../world/solidWorld.js';
import { showNotification } from '../ui/notifications.js';

export const _searchlights = []; // F6: searchlight sweepers (towers here, control towers in bases.js)
export const perimeters = [];    // read by tests/browser-probes.mjs; { name, reg, bases, cx, cz, cos, sin, hu, hv, ground, towers: [{ x, z, top, mesh }], plan, warned }

const FENCE = Object.freeze({
    chunkPanels: 5,    // fence sections (the destructible pieces) are 5 panels long
    height: 4.4,
    towerTop: 16.5,
    drawRange: 1500, linkRange: 900, // the chain link is thinner than a pixel long before the posts are
    alertAltitude: 70, // above the compound's ground: lower than this inside the fence trips the alarm
});

// --- Shared resources -------------------------------------------------------------------------------------
const chainLinkTexture = markShared((() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(210,210,200,1)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(32, 32); g.moveTo(32, 0); g.lineTo(0, 32); g.stroke(); // diamond mesh
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
})());
const flagMat = new THREE.MeshBasicMaterial({ color: 0xcc2200, side: THREE.DoubleSide });
// What is drawn for every gate's pole and flag (core/batches.js); each gate still owns a geometry like it
const [poleGeo, flagGeo] = offSeed(() => [new THREE.CylinderGeometry(0.1, 0.1, 3.4, 5), new THREE.PlaneGeometry(3.5, 1.8)]);
const COL = { steel: 0x7d7f78, darkSteel: 0x4a4c48, wood: 0x7d6039, roof: 0x5e4430, lamp: 0xe8e0b0, red: 0xb3261e, white: 0xe8e4da, cream: 0xcfc6a8, window: 0x223038, sand: 0xa89668 };
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

// Baked, shared geometries (local space, one mesh each)
const towerGeo = markShared(bake([
    ...CORNERS.map(([sx, sz]) => part(new THREE.BoxGeometry(0.45, 12.6, 0.45), COL.wood, { x: sx * 2.1, y: 6.2, z: sz * 2.1, rx: -sz * 0.08, rz: sx * 0.08 })), // splayed legs
    ...[4, 8.5].flatMap(y => [0, 1, 2, 3].map(i => part(new THREE.BoxGeometry(0.2, 0.2, 5.4), COL.wood, { x: [0, 2.0, 0, -2.0][i], y, z: [2.0, 0, -2.0, 0][i], ry: i % 2 ? 0 : Math.PI / 2, rx: i % 2 ? 0.6 : 0, rz: i % 2 ? 0 : 0.6 }))), // braces
    part(new THREE.BoxGeometry(6.2, 0.5, 6.2), COL.wood, { y: 12.4 }),                                  // platform
    part(new THREE.BoxGeometry(6.2, 1.1, 0.18), COL.wood, { y: 13.2, z: 3 }),                           // railings
    part(new THREE.BoxGeometry(6.2, 1.1, 0.18), COL.wood, { y: 13.2, z: -3 }),
    part(new THREE.BoxGeometry(0.18, 1.1, 6.2), COL.wood, { y: 13.2, x: 3 }),
    part(new THREE.BoxGeometry(0.18, 1.1, 6.2), COL.wood, { y: 13.2, x: -3 }),
    ...CORNERS.map(([sx, sz]) => part(new THREE.BoxGeometry(0.22, 2.6, 0.22), COL.wood, { x: sx * 2.9, y: 13.9, z: sz * 2.9 })), // roof posts
    part(new THREE.ConeGeometry(4.6, 1.9, 4), COL.roof, { y: 16.1, ry: Math.PI / 4 }),                   // hipped roof
    part(new THREE.CylinderGeometry(0.55, 0.7, 1.1, 8), COL.darkSteel, { y: 13.3, z: 1.8, rx: Math.PI / 2 }), // searchlight housing
    part(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 8), COL.lamp, { y: 13.3, z: 2.37, rx: Math.PI / 2 }),
]));
const gatePillarGeo = markShared(bake([0, 1, 2, 3, 4].map(i => part(new THREE.BoxGeometry(1.3, 1.25, 1.3), i % 2 ? COL.white : COL.red, { y: 0.62 + i * 1.25 }))));
const boomGeo = markShared(bake([0, 1, 2, 3, 4, 5].map(i => part(new THREE.BoxGeometry(0.32, 0.32, 2.6), i % 2 ? COL.white : COL.red, { z: 1.3 + i * 2.6 }))));
const boothGeo = markShared(bake([
    part(new THREE.BoxGeometry(3.6, 3.2, 3.6), COL.cream, { y: 1.6 }),
    part(new THREE.BoxGeometry(3.7, 0.9, 3.7), COL.window, { y: 2.3 }),       // window band
    part(new THREE.BoxGeometry(4.6, 0.35, 4.6), COL.roof, { y: 3.4 }),
]));
const sandbagWallGeo = markShared(bake(
    [0, 1, 2].flatMap(row => [-3, -1, 1, 3].map(i => part(new THREE.CylinderGeometry(0.55, 0.62, 1.9, 6), COL.sand, { x: i + (row % 2) * 0.9 - 0.45, y: 0.45 + row * 0.62, rz: Math.PI / 2, sx: 0.8 })))
));

// What is drawn for each piece of a gate (looks/buildings.js)
const GATE_LOOKS = new Map([[gatePillarGeo, gatePillarLook], [boomGeo, boomLook], [boothGeo, boothLook], [sandbagWallGeo, sandbagLook]]);

// --- Build ---------------------------------------------------------------------------------------------------
const _wp = new THREE.Vector3();
/** Local airport footprint (runway 40 × 200 along its Z, terminal and tower at +X) — see groundUnits.js. */
const AIRPORT_FOOTPRINT = [[-24, -106], [24, -106], [24, 106], [-24, 106], [36, -34], [36, 10]];

function footprint(bm) {
    const pts = [];
    for (const u of bm.units) {
        const type = u.userData?.type;
        if (!GROUND_CORE.has(type)) continue; // tanks guard the approaches outside the wire
        u.getWorldPosition(_wp);
        if (type === 'airport') {
            const c = Math.cos(u.rotation.y), s = Math.sin(u.rotation.y);
            for (const [lx, lz] of AIRPORT_FOOTPRINT) pts.push([_wp.x + lx * c + lz * s, _wp.z - lx * s + lz * c]);
        } else {
            const r = type === 'hangar' ? 25 : 7;
            pts.push([_wp.x - r, _wp.z - r], [_wp.x + r, _wp.z - r], [_wp.x + r, _wp.z + r], [_wp.x - r, _wp.z + r]);
        }
    }
    return pts;
}

const GROUND_CORE = new Set(['airport', 'hangar', 'truck', 'turret']); // what a compound is built around
const SOLID = { hangar: 20, truck: 6, tank: 7, turret: 6 };           // the wire keeps this far from the middle of one

/** A base with something standing on land to fence in. Fleets are at sea, and hover and strike wings are bases in the air: neither has a compound. */
function landCore(bm) {
    if (bm.position.y <= waterLevel + 0.5) return false;
    return bm.units.some(u => GROUND_CORE.has(u.userData?.type));
}

export function buildBaseFences() {
    offSeed(() => { // scenery: how many posts a map needs must not move anything drawn from its seed
        const bases = baseMarkers.filter(landCore), solids = [];
        for (const u of groundUnits) {
            const r = SOLID[u.userData.type];
            if (!r) continue;
            u.getWorldPosition(_wp);
            solids.push({ x: _wp.x, z: _wp.z, r, base: u.userData.type === 'tank' ? -1 : bases.findIndex(b => b.id === u.userData.baseId) });
        }
        for (const site of civilianSites()) for (const h of site.houses ?? [site]) solids.push({ x: h.x, z: h.z, r: 8, base: -1 });
        const plans = planCompounds(bases.map(bm => ({ core: footprint(bm) })), { heightAt, dryLevel: waterLevel + 0.4, solids });
        plans.forEach((plan, i) => buildCompound(bases[i], plan));
    });
}

function buildCompound(bm, plan) {
    if (!plan.runs.length) return;
    const reg = { posts: [], bases: [bm] };
    _fenceRegistry[bm.id] = reg;
    // One frame material and one mesh material per compound, so damage tints stay within it
    const frameMat = markShared(kitMaterial());
    const meshMat = markShared(new THREE.MeshStandardMaterial({ map: chainLinkTexture, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xb8b8ae, metalness: 0.35, roughness: 0.6 }));
    const P = { name: bm.name, reg, bases: [bm], plan, cx: plan.cx, cz: plan.cz, cos: plan.cos, sin: plan.sin, hu: plan.hu, hv: plan.hv, ground: heightAt(plan.cx, plan.cz), towers: [], warned: false };
    perimeters.push(P);
    for (const run of plan.runs) for (let k = 0; k < run.length - 1; k += FENCE.chunkPanels) buildSection(run.slice(k, k + FENCE.chunkPanels + 1), reg, frameMat, meshMat);
    // The whole wire is two draw calls: every section's frame in one mesh, every section's chain link in another
    const sections = reg.posts.map(p => p.mesh.children);
    const frames = mergeStatic(sections.map(c => c[0]), { range: FENCE.drawRange }), links = mergeStatic(sections.map(c => c[1]), { range: FENCE.linkRange, castShadow: false });
    for (const p of reg.posts) p.touch = () => { frames.touch(); links.touch(); };
    for (const t of plan.towers) buildTower(t, bm, reg, frameMat, P);
    if (plan.gate) buildGate(plan.gate, reg, frameMat);
}

/** One destructible fence section: posts, top rail and a barbed-wire coil (one baked frame), and chain-link panels. */
function buildSection(posts, reg, frameMat, meshMat) {
    const H = FENCE.height, parts = [], quads = [];
    const first = posts[0], end = posts[posts.length - 1], L = Math.hypot(end.x - first.x, end.z - first.z), dx = (end.x - first.x) / L, dz = (end.z - first.z) / L;
    for (let i = 0; i < posts.length; i++) {
        const p = posts[i];
        parts.push(part(new THREE.BoxGeometry(0.28, H + 1, 0.28), COL.steel, { x: p.x, y: p.y + (H + 0.2) / 2, z: p.z })); // 0.4 of it in the ground
        parts.push(part(new THREE.BoxGeometry(0.12, 0.12, 0.9), COL.darkSteel, { x: p.x - dz * 0.3, y: p.y + H + 0.55, z: p.z + dx * 0.3, ry: Math.atan2(-dz, dx) + Math.PI / 2, rx: -0.5 })); // outrigger
        const q = posts[i + 1];
        if (!q) continue;
        quads.push([p, q]);
        const len = Math.hypot(q.x - p.x, q.z - p.z), rise = q.y - p.y, ry = Math.atan2(q.x - p.x, q.z - p.z), top = (p.y + q.y) / 2 + H;
        parts.push(part(new THREE.BoxGeometry(0.1, 0.1, Math.hypot(len, rise)), COL.darkSteel, { x: (p.x + q.x) / 2, y: top, z: (p.z + q.z) / 2, ry, rx: -Math.atan2(rise, len), order: 'YXZ' })); // follows the slope
        const strands = Math.max(2, Math.round(len * 0.6));
        for (let s = 0; s < strands; s++) { // concertina coil: short slanted strands zig-zagging along the top (baked, no extra draw call)
            const t = (s + 0.5) / strands;
            parts.push(part(new THREE.BoxGeometry(0.07, 0.07, 0.9), 0x9a9a90, { x: p.x + (q.x - p.x) * t, y: p.y + rise * t + H + 0.75, z: p.z + (q.z - p.z) * t, ry: ry + (s % 2 ? 0.9 : -0.9), rx: s % 2 ? 0.5 : -0.5 }));
        }
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bake(parts), frameMat));
    const pos = [], uv = [], r = H / 1.6; // the texture repeats every 1.6 units
    for (const [p, q] of quads) {
        const u = Math.hypot(q.x - p.x, q.z - p.z) / 1.6;
        pos.push(p.x, p.y, p.z, q.x, q.y, q.z, q.x, q.y + H, q.z, p.x, p.y, p.z, q.x, q.y + H, q.z, p.x, p.y + H, p.z);
        uv.push(0, 0, u, 0, u, r, 0, 0, u, r, 0, r);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, meshMat));
    scene.add(g);
    const mid = posts[Math.floor(posts.length / 2)];
    reg.posts.push({ mesh: g, worldPos: new THREE.Vector3(mid.x, mid.y + H / 2, mid.z) });
}

/** A corner watchtower with a sweeping searchlight (range 90 — the airport control-tower lights use 140). */
function buildTower({ x, y, z }, bm, reg, frameMat, P) {
    const m = batchLook(new THREE.Mesh(towerGeo, frameMat), watchtowerLook(), lookMaterial());
    m.position.set(x, y, z); m.rotation.y = Math.atan2(x - P.cx, z - P.cz); // searchlight side faces out
    scene.add(m);
    const slY = y + 13.3;
    const spot = createVirtualLight(0xffffaa, 1.2, 120, x, slY, z); // lit via the light budget
    reg.posts.push({ mesh: m, worldPos: new THREE.Vector3(x, y + 8, z), light: spot });
    reg.posts.push({ mesh: spot, worldPos: new THREE.Vector3(x, slY, z) });
    P.towers.push({ x, z, top: y + FENCE.towerTop, mesh: m });
    _searchlights.push({ spot, worldPos: new THREE.Vector3(x, slY, z), angle: Math.random() * Math.PI * 2,
        speed: (0.004 + Math.random() * 0.004) * (Math.random() > 0.5 ? 1 : -1), range: 90, halfAngle: Math.PI / 7, baseIds: [bm.id] });
}

/** Striped pillars, a boom barrier, a guard booth inside and a sandbag chicane outside; one part down takes all. */
function buildGate(gate, reg, frameMat) {
    const { dx, dz, pillars: [near, far] } = gate, along = Math.atan2(dx, dz), start = reg.posts.length;
    const add = (geo, { x, y, z }, ry) => { const m = batchLook(new THREE.Mesh(geo, frameMat), GATE_LOOKS.get(geo)(), lookMaterial()); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); reg.posts.push({ mesh: m, worldPos: new THREE.Vector3(x, y + 2, z) }); };
    add(gatePillarGeo, near, along);
    add(gatePillarGeo, far, along);
    add(boomGeo, { ...near, y: gate.y + 3.1 }, along); // pivots at one pillar, spans the gap
    if (gate.booth) add(boothGeo, gate.booth, along);
    for (const at of gate.sandbags) add(sandbagWallGeo, at, along + Math.PI / 2);
    // Flag over the gate (main.js turns it with the wind)
    const fp = new THREE.Group(); fp.position.set(far.x, far.y + 9.5, far.z);
    const pole = batch(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 5), frameMat), { geometry: poleGeo, range: 900 }); pole.position.y = -1.7;
    const flag = batch(new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.8), flagMat.clone()), { geometry: flagGeo, range: 900 }); flag.position.set(1.75, -0.9, 0);
    fp.add(pole, flag); scene.add(fp);
    reg.posts.push({ mesh: fp, worldPos: fp.position.clone() });
    _flagMeshes.push({ mesh: fp });
    const pieces = reg.posts.slice(start);
    for (const g of pieces) g.gateGroup = pieces;
}

// --- Play ------------------------------------------------------------------------------------------------------
/** Per simulated frame while flying: low flight inside a compound trips its alarm; towers are solid. */
export function updateBasePerimeters() {
    // In a room no compound of the islands is breached and none of its towers is flown into: they stand at island
    // coordinates under the room (D-04). And while the plane is held (world/solidWorld.js) nothing is read off its pose (D-15)
    if (solidWorld() || roomHold()) return;
    const p = plane.position;
    for (const P of perimeters) {
        if (P.bases.every(b => b.eliminated)) continue;
        const dx = p.x - P.cx, dz = p.z - P.cz, u = dx * P.cos + dz * P.sin, v = -dx * P.sin + dz * P.cos;
        if (Math.abs(u) < P.hu + 6 && Math.abs(v) < P.hv + 6) {
            for (const t of P.towers) if (t.mesh.parent && (p.x - t.x) ** 2 + (p.z - t.z) ** 2 < 3.6 * 3.6 && p.y < t.top) { triggerGameOver(); return; }
        }
        if (Math.abs(u) < P.hu && Math.abs(v) < P.hv && p.y < P.ground + FENCE.alertAltitude) {
            P.reg.alarmState = true; P.reg.alarmTimer = 480; // ai.js: this base's turrets fire faster
            for (const sl of _searchlights) {
                if (!sl.baseIds.some(id => P.bases.some(b => b.id === id))) continue;
                if (!sl.idleColor) sl.idleColor = sl.spot.color.clone();
                sl.spot.color.setHex(0xff4400); sl.alarmed = true;
            }
            if (!P.warned) { P.warned = true; showNotification(tr`⚠ ${P.name} — perimeter breached, defences alerted`, false, { local: true }); }
        } else if (!P.reg.alarmState) P.warned = false;
    }
}

// F5: knock down fence sections, towers and gates within `radius` of an explosion
export function _damageFenceNear(pos, radius) {
    const rSq = radius * radius;
    for (const reg of new Set(Object.values(_fenceRegistry))) {
        const toRemove = new Set();
        for (const p of reg.posts) {
            if (pos.distanceToSquared(p.worldPos) >= rSq) continue;
            toRemove.add(p.mesh);
            if (p.light) toRemove.add(p.light);                       // a tower takes its searchlight with it
            if (p.gateGroup) p.gateGroup.forEach(gp => toRemove.add(gp.mesh));
        }
        if (!toRemove.size) continue;
        for (let pi = reg.posts.length - 1; pi >= 0; pi--) {
            const m = reg.posts[pi].mesh;
            if (!toRemove.has(m)) continue;
            if (m.isVirtualLight) {
                // Virtual searchlight: the real light pool is fixed, so removal never recompiles shaders
                removeVirtualLight(m);
                const i = _searchlights.findIndex(sl => sl.spot === m);
                if (i > -1) _searchlights.splice(i, 1);
            } else {
                scene.remove(m);
                disposeGroup(m); // frees only what this piece owns; shared geometries and compound materials stay
                const fi = _flagMeshes.findIndex(f => f.mesh === m);
                if (fi > -1) _flagMeshes.splice(fi, 1);
            }
            reg.posts.splice(pi, 1);
        }
    }
}

const _lean = new THREE.Matrix4(), _leanEuler = new THREE.Euler();
/**
 * Lean a fence section about its foot. Its vertices are in world coordinates (its mesh sits at the world's origin), so
 * turning the mesh itself would swing it away across the island.
 */
function leanSection(p, rx, rz) {
    const { x, y, z } = p.worldPos, foot = y - FENCE.height / 2;
    _lean.makeTranslation(x, foot, z).multiply(new THREE.Matrix4().makeRotationFromEuler(_leanEuler.set(rx, 0, rz))).multiply(new THREE.Matrix4().makeTranslation(-x, -foot, -z));
    for (const piece of p.mesh.children) piece.geometry.attributes.position.applyMatrix4(_lean); // a view into the merged mesh
    p.touch();
}

// F10: scorch and sag the compound as its base loses units
export function _updateFenceDamageState(bmId) {
    const reg = _fenceRegistry[bmId];
    if (!reg) return;
    let alive = 0, total = 0;
    for (const bm of reg.bases) { alive += bm.alive; total += bm.total; }
    const dmg = total > 0 ? 1 - alive / total : 0; // 0 intact … 1 wiped out
    const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color(0.45, 0.28, 0.16), dmg);
    reg.posts.forEach(p => {
        if (p.mesh.isVirtualLight) return;
        p.mesh.traverse(child => { if (child.isMesh && child.material?.color && !child.material.map) child.material.color.copy(tint); });
        if (!p.tiltApplied && dmg > 0.15 && Math.random() < dmg * 0.2) {
            const rz = (Math.random() - 0.5) * 0.3 * dmg, rx = (Math.random() - 0.5) * 0.2 * dmg;
            if (p.touch) leanSection(p, rx, rz);
            else { p.mesh.rotation.z += rz; p.mesh.rotation.x += rx; }
            p.tiltApplied = true;
        }
    });
}
