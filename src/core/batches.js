/**
 * Draw many alike objects in one call.
 *
 * The world is made of a few models repeated hundreds of times: hearts, hoops, markers, tanks, turrets, watchtowers,
 * fence sections. Each used to be a draw call of its own. Here the objects stay what they are for the game — meshes in
 * the scene and in the registries, with their position, visibility, material colour and collision boxes — but the
 * renderer skips them (a layer the camera does not see) and draws their copies instead:
 *
 *   batch(mesh, opts)     the mesh is drawn as one instance of an InstancedMesh shared by every mesh with its geometry
 *   mergeStatic(meshes)   meshes that never move, each with its own geometry (fence sections, sea stacks), become one
 *                         mesh; a piece that leaves the scene collapses out of it
 *   nearOnly(obj, range)  a small thing kept out of the picture while it is further away than `range` (labels, lines)
 *
 * updateBatches() runs once per drawn frame, after the world matrices are current. It reads the meshes and never writes
 * to them, so nothing has to be told when a unit moves, blinks, is tinted, is destroyed or is parked by a room: an
 * object that is not in the scene, or whose `visible` (or a parent's) is false, is simply not drawn.
 */
import { gfxRoot, scene } from './scene.js';
import { offSeed } from './offSeed.js';
import { quality } from './quality.js';

/** Objects on this layer are in the scene but never drawn themselves. */
export const LOGIC_LAYER = 1;
/** A model with a plain version (`far`) is drawn in detail within this many times its own radius, by graphics level. */
const DETAIL_REACH = { low: 9, medium: 16, high: 28 };
/** The same for scenery merged into one look: world units from its edge. */
const SCENERY_REACH = { low: 150, medium: 600, high: 1400 };
const SHADOW_REACH = 320; // casters this close to the eye are drawn even outside the view: their shadow may be inside it

const batches = new Map(); // geometry → { opts, entries, capacity, levels: [near, far?] of { geometry, material, mesh, n } }
const merged = [];         // { mesh, pieces: [{ mesh, from, count, live }], range }
const near = [];           // { obj, rangeSq | fn }

/** The one place that decides whether a game object is drawn: attached to the scene, and visible all the way up. */
function shown(o) {
    for (let p = o; p; p = p.parent) {
        if (!p.visible) return false;
        if (p === scene) return true;
    }
    return false;
}
const attached = o => { let p = o; while (p.parent) p = p.parent; return p === scene; };

/**
 * Draw `mesh` as an instance. `opts` are read from the first mesh of a geometry:
 *   geometry, scale   draw this geometry instead, scaled (hoops: one ring for every radius)
 *   material          material of the instances; default: the mesh's own if `shared`, else a copy of it, white, and the
 *                     colour comes from each mesh's material (units tinted one by one)
 *   shared            every mesh uses the same material: draw with it, no colour per instance
 *   look              the material of `geometry` when it is a detailed look (core/skins.js); it stays white, like the copy
 *   far               the plain geometry drawn from further away than DETAIL_REACH, with a copy of the mesh's own material
 *   range             world units beyond which it is not drawn
 */
export function batch(mesh, { geometry = mesh.geometry, scale = 1, shared = false, range = Infinity, look = null, far = null } = {}) {
    let b = batches.get(geometry);
    if (!b) {
        const levels = [{ geometry, material: look ?? (shared ? mesh.material : null), mesh: null, n: 0 }];
        if (far) levels.push({ geometry: far, material: null, mesh: null, n: 0 });
        const reach = Math.max(...levels.map(({ geometry: g }) => { if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.center.length() + g.boundingSphere.radius; }));
        batches.set(geometry, b = { shared, range, entries: [], levels, capacity: 0, source: mesh.material, reach });
    }
    mesh.layers.set(LOGIC_LAYER);
    b.entries.push({ mesh, scale });
    return mesh;
}
/** Draw `mesh` as the detailed `geometry` (core/skins.js) near by and as itself from afar; it goes on colliding as itself. */
export const batchLook = (mesh, geometry, look, opts = {}) => batch(mesh, { geometry, look, far: mesh.geometry, ...opts });

function build(b) {
    offSeed(() => {
        b.capacity = Math.ceil(b.entries.length * 1.25) + 4;
        for (const level of b.levels) {
            if (level.mesh) { gfxRoot.remove(level.mesh); level.mesh.dispose(); }
            if (!level.material) { level.material = b.source.clone(); level.material.color.setRGB(1, 1, 1); }
            const m = level.mesh = new THREE.InstancedMesh(level.geometry, level.material, b.capacity);
            m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            if (!b.shared) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.capacity * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
            m.frustumCulled = false; // culled one by one below
            m.matrixAutoUpdate = false;
            m.castShadow = m.receiveShadow = true;
            m.name = 'batch';
            gfxRoot.add(m);
        }
    });
}

/**
 * One mesh out of many that stand still. Every piece keeps its own geometry object, now a view into the merged arrays,
 * so moving its vertices there (a sagging fence) moves them on screen: call touch(piece) afterwards.
 * `looks` draws other geometry in their place, one per mesh, in `material` (core/skins.js); the pieces keep their own.
 * A single mesh with a look is drawn as itself from beyond SCENERY_REACH.
 * @returns {{ mesh: THREE.Mesh, touch: (piece: THREE.Mesh) => void } | null}
 */
export function mergeStatic(meshes, { range = Infinity, castShadow = true, looks = null, material = meshes[0]?.material } = {}) {
    if (!meshes.length) return null;
    return offSeed(() => {
        const drawn = looks ?? meshes.map(m => m.geometry), model = drawn[0].attributes, names = Object.keys(model), total = drawn.reduce((n, g) => n + g.attributes.position.count, 0);
        const out = new THREE.BufferGeometry(), arrays = {};
        for (const name of names) {
            const { itemSize, normalized, array } = model[name];
            arrays[name] = new array.constructor(total * itemSize);
            out.setAttribute(name, new THREE.BufferAttribute(arrays[name], itemSize, normalized));
        }
        const pieces = [];
        let from = 0;
        meshes.forEach((m, i) => {
            m.updateWorldMatrix(true, false);
            const g = drawn[i], count = g.attributes.position.count, baked = !m.matrixWorld.equals(IDENTITY);
            for (const name of names) {
                const a = g.attributes[name], view = arrays[name].subarray(from * a.itemSize, (from + count) * a.itemSize);
                view.set(a.array);
                const moved = new THREE.BufferAttribute(view, a.itemSize, a.normalized);
                if (!baked) { if (!looks) g.setAttribute(name, moved); }
                else if (name === 'position') moved.applyMatrix4(m.matrixWorld);
                else if (name === 'normal') moved.applyNormalMatrix(_n.getNormalMatrix(m.matrixWorld));
            }
            m.layers.set(LOGIC_LAYER);
            m.matrixAutoUpdate = false; // it stands still: no matrix to compose every frame
            pieces.push({ mesh: m, from, count, live: true });
            from += count;
        });
        out.computeBoundingSphere();
        const mesh = new THREE.Mesh(out, material);
        mesh.matrixAutoUpdate = false;
        mesh.castShadow = castShadow; mesh.receiveShadow = true;
        mesh.name = 'merged';
        gfxRoot.add(mesh);
        merged.push({ mesh, pieces, range, plain: looks && meshes.length === 1 ? meshes[0] : null });
        return { mesh, touch() { out.attributes.position.needsUpdate = true; if (out.attributes.normal) out.attributes.normal.needsUpdate = true; } };
    });
}
const IDENTITY = new THREE.Matrix4(), _n = new THREE.Matrix3();

/** Keep `obj` out of the picture beyond `range` units (a number, or a function read every frame). Its `visible` stays the game's. */
export function nearOnly(obj, range, onShow = null) { near.push({ obj, range, onShow }); return obj; }

const frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _eye = new THREE.Vector3(), _sphere = new THREE.Sphere();
const stats = { instances: 0, batches: 0 };
/** Once per drawn frame, after scene.updateMatrixWorld() and the camera's. */
export function updateBatches(camera, shadows) {
    frustum.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    _eye.setFromMatrixPosition(camera.matrixWorld);
    stats.instances = stats.batches = 0;
    const detailReach = DETAIL_REACH[quality().name];
    for (const b of batches.values()) {
        if (b.entries.length > b.capacity) build(b);
        const [near, far] = b.levels, rangeSq = b.range * b.range;
        for (const level of b.levels) level.n = 0;
        for (let i = b.entries.length - 1; i >= 0; i--) {
            const { mesh, scale } = b.entries[i];
            if (!mesh.parent || !shown(mesh)) continue;
            const e = mesh.matrixWorld.elements, dx = e[12] - _eye.x, dy = e[13] - _eye.y, dz = e[14] - _eye.z, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > rangeSq) continue;
            _sphere.center.set(e[12], e[13], e[14]);
            _sphere.radius = b.reach * scale * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
            if (!frustum.intersectsSphere(_sphere) && !(shadows && d2 < SHADOW_REACH * SHADOW_REACH)) continue;
            const level = far && d2 > (_sphere.radius * detailReach) ** 2 ? far : near;
            const to = level.mesh.instanceMatrix.array, color = level.mesh.instanceColor?.array, n = level.n++, at = n * 16;
            if (scale === 1) to.set(e, at);
            else { for (let k = 0; k < 12; k++) to[at + k] = e[k] * scale; to[at + 12] = e[12]; to[at + 13] = e[13]; to[at + 14] = e[14]; to[at + 15] = 1; }
            if (color) { const c = mesh.material.color; color[n * 3] = c.r; color[n * 3 + 1] = c.g; color[n * 3 + 2] = c.b; }
        }
        for (const { mesh: m, n } of b.levels) {
            m.count = n; m.visible = n > 0;
            if (!n) continue;
            stats.instances += n; stats.batches++;
            upload(m.instanceMatrix, n * 16);
            if (m.instanceColor) upload(m.instanceColor, n * 3);
        }
    }
    for (const g of merged) {
        let any = false;
        for (const p of g.pieces) if (p.live && attached(p.mesh)) { any = true; break; }
        const c = g.mesh.geometry.boundingSphere, away = _eye.distanceTo(c.center) - c.radius, plain = !!g.plain && away > SCENERY_REACH[quality().name];
        g.mesh.visible = any && !plain && (g.range === Infinity || away < g.range);
        g.plain?.layers.set(plain ? 0 : LOGIC_LAYER);
        if (!any) continue; // all gone, or parked together by a room: they may come back
        for (const p of g.pieces) if (p.live && !attached(p.mesh)) collapse(g, p);
    }
    for (let i = near.length - 1; i >= 0; i--) {
        const { obj, range, onShow } = near[i];
        if (!obj.parent) continue;
        const e = obj.matrixWorld.elements, r = typeof range === 'function' ? range() : range;
        const close = (e[12] - _eye.x) ** 2 + (e[13] - _eye.y) ** 2 + (e[14] - _eye.z) ** 2 < r * r;
        obj.layers.set(close ? 0 : LOGIC_LAYER);
        if (close && onShow && obj.visible) onShow();
    }
}
function upload(attribute, length) {
    attribute.clearUpdateRanges(); attribute.addUpdateRange(0, length);
    attribute.needsUpdate = true;
}
/** A piece is gone: all its triangles shrink to one point. */
function collapse(g, p) {
    p.live = false;
    const a = g.mesh.geometry.attributes.position, x = a.array;
    for (let i = p.from * 3; i < (p.from + p.count) * 3; i += 3) { x[i] = x[p.from * 3]; x[i + 1] = x[p.from * 3 + 1]; x[i + 2] = x[p.from * 3 + 2]; }
    a.needsUpdate = true;
}

/** Forget objects that are gone for good (core/utils.js disposeGroup). */
const gone = new Set();
export function unbatch(obj) { gone.add(obj); if (gone.size > 32) sweep(); }
function sweep() {
    for (const b of batches.values()) b.entries = b.entries.filter(e => !gone.has(e.mesh));
    for (let i = near.length - 1; i >= 0; i--) if (gone.has(near[i].obj)) near.splice(i, 1);
    gone.clear();
}
/** For the profiler and tests. */
export const batchStats = () => ({ ...stats, merged: merged.length, registered: [...batches.values()].reduce((n, b) => n + b.entries.length, 0) });
